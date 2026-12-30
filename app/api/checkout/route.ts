// POST /api/checkout  { editionId }
// Sets one copy of the current Kee Edition aside for 35 minutes, then opens a
// Stripe checkout page for it. Price and title are read from Sanity here, never
// taken from the page. Answers { url } to send the buyer to, or { error }.

import { revalidatePath } from 'next/cache'

import { urlFor } from '@/sanity/lib/image'
import { checkoutSettings, siteUrl } from '@/app/lib/checkout/config'
import { getStripe } from '@/app/lib/checkout/stripe'
import { loadEdition, placeHold, releaseHold } from '@/app/lib/checkout/store'
import { CHECKOUT_PAGE_MINUTES, isSafeDocId } from '@/app/lib/checkout/stock'

export const runtime = 'nodejs'

const MESSAGES = {
  closed: 'Online checkout isn’t open yet. Please use the contact form to buy this print.',
  missing: 'This print isn’t available to buy online.',
  soldout: 'Sorry, this edition is sold out.',
  held: 'The last copy is on hold while someone checks out. Please try again in about 30 minutes.',
  busy: 'Lots of people are buying right now. Please try again in a moment.',
  stripe: 'Checkout couldn’t open just now. Please try again in a moment.',
} as const

const fail = (status: number, reason: keyof typeof MESSAGES) =>
  Response.json({ error: MESSAGES[reason], reason }, { status })

export async function POST(request: Request) {
  const config = checkoutSettings()
  if (!config.ok) {
    console.warn('[checkout] closed, missing settings:', config.missing.join(', '))
    return fail(503, 'closed')
  }
  const { settings } = config

  let editionId: unknown
  try {
    editionId = ((await request.json()) as { editionId?: unknown })?.editionId
  } catch {
    return fail(400, 'missing')
  }
  if (!isSafeDocId(editionId)) return fail(400, 'missing')

  const edition = await loadEdition(editionId)
  if (!edition || edition.active !== true || !edition.price || edition.price <= 0 || !edition.editionSize) {
    return fail(404, 'missing')
  }

  const held = await placeHold(edition, settings.mode)
  if (!held.ok) {
    if (held.reason === 'not-for-sale') return fail(404, 'missing')
    return fail(409, held.reason)
  }

  const base = siteUrl(request)
  const title = edition.title || 'Kee Edition'
  const imageUrl = edition.image?.asset ? urlFor(edition.image).width(1200).auto('format').url() : undefined
  const afterSubmit = [
    settings.returnsUrl && `Returns and refunds: ${settings.returnsUrl}`,
    settings.privacyUrl && `Privacy: ${settings.privacyUrl}`,
  ]
    .filter(Boolean)
    .join('  ·  ')

  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: Math.round(edition.price * 100), // Stripe counts in cents
              product_data: {
                name: `${settings.brand} · Kee Edition: ${title}`,
                description:
                  [edition.format, edition.paper].filter(Boolean).join(' · ') || 'Signed print from Kee Gallery',
                ...(imageUrl ? { images: [imageUrl] } : {}),
              },
            },
          },
        ],
        // Cards (with Apple Pay and Google Pay) and Link. Bank debits stay off:
        // they take days to clear, longer than a hold lasts.
        allowed_payment_method_types: ['card', 'link'],
        // Card statement reads "<TWAY prefix>* KEEGALLERY" so buyers know what they bought.
        payment_intent_data: {
          statement_descriptor_suffix: settings.statementSuffix,
          description: `Kee Gallery · Kee Edition: ${title}`,
          metadata: { site: 'kee.gallery', editionId: edition._id },
        },
        expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_PAGE_MINUTES * 60,
        shipping_address_collection: {
          allowed_countries: settings.shipTo,
        },
        shipping_options: [
          {
            shipping_rate_data: {
              type: 'fixed_amount',
              display_name: settings.shippingLabel,
              fixed_amount: { amount: settings.shippingCents, currency: 'usd' },
            },
          },
        ],
        automatic_tax: { enabled: settings.collectSalesTax },
        custom_text: {
          submit: { message: settings.turnaroundLine },
          ...(afterSubmit ? { after_submit: { message: afterSubmit } } : {}),
        },
        metadata: {
          site: 'kee.gallery',
          kind: 'kee-edition',
          editionId: edition._id,
          editionTitle: title,
          holdId: held.hold.holdId,
          stockId: held.stockId,
        },
        success_url: `${base}/thanks?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/prints#kee-edition`,
      },
      // A retried request for the same hold never opens a second checkout.
      { idempotencyKey: `kee-hold-${held.hold.holdId}` },
    )
    if (!session.url) throw new Error('Stripe returned no checkout url')
    revalidatePath('/prints')
    revalidatePath('/')
    return Response.json({ url: session.url })
  } catch (e) {
    console.error('[checkout] Stripe failed, giving the copy back:', e instanceof Error ? e.message : e)
    await releaseHold(held.stockId, held.hold.holdId).catch((err) =>
      console.error('[checkout] could not release hold', held.hold.holdId, err),
    )
    return fail(502, 'stripe')
  }
}
