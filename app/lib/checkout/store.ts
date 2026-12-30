// Reads and writes the stock and order documents in Sanity.
// Server-only: uses the write token. Never import this from a client component.
//
// Every write to a stock document is checked against the version it was read at
// (Sanity's ifRevisionID). If someone else changed it in between, Sanity answers
// 409 and we read it again and retry, so two buyers can never both get the last copy.

import { groq } from 'next-sanity'
import type Stripe from 'stripe'

import { writeClient } from '@/sanity/lib/writeClient'
import {
  type CheckoutMode,
  type EditionCounts,
  type Hold,
  type StockDoc,
  availability,
  holdsWithout,
  newHold,
  orderIdFor,
  startingSold,
  stockIdFor,
} from './stock'

/* eslint-disable @typescript-eslint/no-explicit-any */

export type EditionForSale = EditionCounts & {
  title?: string
  price?: number
  format?: string
  paper?: string
  image?: any
  active?: boolean
}

const isConflict = (e: unknown) => (e as { statusCode?: number })?.statusCode === 409

const editionQuery = groq`*[_type == "keeEdition" && _id == $id][0]{
  _id, title, price, format, paper, image, active, editionSize, editionRemaining
}`

/** The published Kee Edition, read fresh (no CDN), never a draft. */
export async function loadEdition(editionId: string): Promise<EditionForSale | null> {
  return writeClient.fetch(editionQuery, { id: editionId }, { perspective: 'published', useCdn: false })
}

async function getStock(id: string): Promise<StockDoc | null> {
  return ((await writeClient.getDocument(id)) as StockDoc | undefined) ?? null
}

/** The edition's stock document, made on first use with its starting sold count. */
export async function ensureStock(edition: EditionCounts, mode: CheckoutMode): Promise<StockDoc> {
  const id = stockIdFor(edition._id, mode)
  const existing = await getStock(id)
  if (existing) return existing
  await writeClient.createIfNotExists({
    _id: id,
    _type: 'stock',
    edition: { _type: 'reference', _ref: edition._id, _weak: true },
    mode,
    sold: startingSold(edition, mode),
    holds: [],
  })
  const made = await getStock(id)
  if (!made) throw new Error(`Could not make stock document ${id}`)
  return made
}

export type HoldResult =
  | { ok: true; stockId: string; hold: Hold }
  | { ok: false; reason: 'soldout' | 'held' | 'not-for-sale' | 'busy' }

/** Set one copy aside for a buyer. Up to 3 tries if the stock changes under us. */
export async function placeHold(edition: EditionCounts, mode: CheckoutMode): Promise<HoldResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const stock = await ensureStock(edition, mode)
    const now = Date.now()
    const a = availability(edition, stock, mode, now)
    if (a.state !== 'available') return { ok: false, reason: a.state }
    const hold = newHold(now, crypto.randomUUID())
    try {
      await writeClient
        .patch(stock._id)
        .ifRevisionId(stock._rev!)
        .set({ holds: [...holdsWithout(stock.holds, undefined, now), hold] })
        .commit()
      return { ok: true, stockId: stock._id, hold }
    } catch (e) {
      if (!isConflict(e)) throw e
    }
  }
  return { ok: false, reason: 'busy' }
}

/** Give a held copy back (checkout expired or Stripe failed). Safe to repeat. */
export async function releaseHold(stockId: string, holdId: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const stock = await getStock(stockId)
    if (!stock || !(stock.holds ?? []).some((h) => h.holdId === holdId)) return
    try {
      await writeClient
        .patch(stockId)
        .ifRevisionId(stock._rev!)
        .set({ holds: holdsWithout(stock.holds, holdId, Date.now()) })
        .commit()
      return
    } catch (e) {
      if (!isConflict(e)) throw e
    }
  }
  throw new Error(`Could not release hold ${holdId} on ${stockId}`)
}

function orderDocument(
  session: Stripe.Checkout.Session,
  mode: CheckoutMode,
  editionId: string,
  holdFound: boolean,
  oversold: boolean,
) {
  const ship = session.collected_information?.shipping_details
  const addr = ship?.address
  const buyer = session.customer_details
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
  const dollars = (cents: number | null | undefined) => (typeof cents === 'number' ? cents / 100 : undefined)
  const checks = [
    !holdFound && 'No hold was found for this sale (it may have run out first). Check the sold count in Stock.',
    oversold && 'This sale took the sold count past the edition size. Check the sold count in Stock.',
  ].filter(Boolean) as string[]
  return {
    _id: orderIdFor(session.id, mode),
    _type: 'order',
    mode,
    edition: { _type: 'reference', _ref: editionId, _weak: true },
    title: session.metadata?.editionTitle || '',
    amountTotal: dollars(session.amount_total),
    shippingCost: dollars(session.shipping_cost?.amount_total),
    tax: dollars(session.total_details?.amount_tax),
    currency: (session.currency || 'usd').toUpperCase(),
    buyerName: buyer?.name || ship?.name || '',
    email: buyer?.email || '',
    phone: buyer?.phone || '',
    shippingName: ship?.name || '',
    shippingAddress: {
      line1: addr?.line1 || '',
      line2: addr?.line2 || '',
      city: addr?.city || '',
      state: addr?.state || '',
      postalCode: addr?.postal_code || '',
      country: addr?.country || '',
    },
    stripeSessionId: session.id,
    stripePaymentUrl: paymentIntent
      ? `https://dashboard.stripe.com/${mode === 'live' ? '' : 'test/'}payments/${paymentIntent}`
      : '',
    paidAt: new Date().toISOString(),
    needsCheck: checks.join(' '),
    shipped: false,
  }
}

/**
 * Turn a paid checkout into an order and one more copy sold, in one all-or-nothing
 * transaction. The order id comes from the Stripe session id, so a second delivery of
 * the same event finds the order already there and changes nothing.
 */
export async function recordSale(
  session: Stripe.Checkout.Session,
  mode: CheckoutMode,
): Promise<'recorded' | 'already-recorded'> {
  const editionId = session.metadata?.editionId
  const holdId = session.metadata?.holdId
  if (!editionId) throw new Error(`Checkout ${session.id} has no editionId in its metadata`)
  const orderId = orderIdFor(session.id, mode)

  for (let attempt = 0; attempt < 5; attempt++) {
    if (await writeClient.getDocument(orderId)) return 'already-recorded'

    const edition = (await loadEdition(editionId)) ?? { _id: editionId }
    const stock = await ensureStock(edition, mode)
    const now = Date.now()
    const holdFound = (stock.holds ?? []).some((h) => h.holdId === holdId)
    const sold = (stock.sold ?? 0) + 1
    const oversold = Boolean(edition.editionSize && sold > edition.editionSize)

    try {
      await writeClient
        .transaction()
        .create(orderDocument(session, mode, editionId, holdFound, oversold))
        .patch(
          writeClient
            .patch(stock._id)
            .ifRevisionId(stock._rev!)
            .set({ sold, holds: holdsWithout(stock.holds, holdId, now) }),
        )
        .commit()
      return 'recorded'
    } catch (e) {
      // 409: the order already exists (repeat delivery) or the stock changed. Loop and look again.
      if (!isConflict(e)) throw e
    }
  }
  throw new Error(`Could not record sale for checkout ${session.id}`)
}
