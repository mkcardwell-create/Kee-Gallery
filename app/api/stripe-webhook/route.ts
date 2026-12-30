// POST /api/stripe-webhook
// Stripe calls this when a checkout is paid or runs out of time. A paid checkout
// becomes an order in Studio and one more copy sold; an expired one gives its
// held copy back. Every step is safe to repeat, since Stripe can send an event twice.

import { revalidatePath } from 'next/cache'
import type Stripe from 'stripe'

import { checkoutMode } from '@/app/lib/checkout/config'
import { getStripe } from '@/app/lib/checkout/stripe'
import { recordSale, releaseHold } from '@/app/lib/checkout/store'
import { isSafeDocId, stockIdFor } from '@/app/lib/checkout/stock'

export const runtime = 'nodejs'

const ok = (note: string) => Response.json({ received: true, note })

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !process.env.STRIPE_SECRET_KEY || !process.env.SANITY_API_WRITE_TOKEN) {
    return Response.json({ error: 'Webhook not set up' }, { status: 503 })
  }

  // The signature is checked against the exact text Stripe sent, so read it raw.
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')
  let event: Stripe.Event
  try {
    if (!signature) throw new Error('No stripe-signature header')
    event = getStripe().webhooks.constructEvent(body, signature, secret)
  } catch (e) {
    console.warn('[stripe-webhook] rejected:', e instanceof Error ? e.message : e)
    return Response.json({ error: 'Bad signature' }, { status: 400 })
  }

  const mode = checkoutMode()
  // Test events never touch live counts, and the other way round.
  if (event.livemode !== (mode === 'live')) return ok(`ignored: ${event.livemode ? 'live' : 'test'} event in ${mode} mode`)

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object
        if (session.metadata?.kind !== 'kee-edition') return ok('ignored: not a Kee Edition checkout')
        if (session.payment_status !== 'paid') return ok('ignored: not paid yet')
        const result = await recordSale(session, mode)
        revalidatePath('/prints')
        revalidatePath('/')
        return ok(result)
      }
      case 'checkout.session.expired': {
        const session = event.data.object
        const editionId = session.metadata?.editionId
        const holdId = session.metadata?.holdId
        if (session.metadata?.kind !== 'kee-edition' || !isSafeDocId(editionId) || !holdId) {
          return ok('ignored: not a Kee Edition checkout')
        }
        await releaseHold(stockIdFor(editionId, mode), holdId)
        revalidatePath('/prints')
        revalidatePath('/')
        return ok('hold released')
      }
      default:
        return ok(`ignored: ${event.type}`)
    }
  } catch (e) {
    // Stripe retries on a 500, and every step above is safe to repeat.
    console.error('[stripe-webhook] failed on', event.type, event.id, e)
    return Response.json({ error: 'Could not process event' }, { status: 500 })
  }
}
