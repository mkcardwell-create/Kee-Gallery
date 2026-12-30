import type { Metadata } from 'next'
import Link from 'next/link'

import { checkoutSettings } from '@/app/lib/checkout/config'
import { getStripe } from '@/app/lib/checkout/stripe'

export const metadata: Metadata = {
  title: 'Thank you',
  robots: { index: false, follow: false },
}

type Found = { name?: string; email?: string; item?: string; paid: boolean; test: boolean }

// Looks the checkout up in Stripe to say what was bought. The order itself is
// recorded by the webhook, not by this page, so a closed tab loses nothing.
async function lookUp(sessionId: string | undefined): Promise<Found | null> {
  if (!sessionId || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId) || !process.env.STRIPE_SECRET_KEY) return null
  try {
    const s = await getStripe().checkout.sessions.retrieve(sessionId)
    if (s.metadata?.kind !== 'kee-edition') return null
    return {
      name: s.customer_details?.name?.split(' ')[0] || undefined,
      email: s.customer_details?.email || undefined,
      item: s.metadata?.editionTitle || undefined,
      paid: s.payment_status === 'paid',
      test: !s.livemode,
    }
  } catch {
    return null
  }
}

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams
  const found = await lookUp(session_id)
  const config = checkoutSettings()
  const settings = config.ok ? config.settings : null

  return (
    <div className="page-intro thanks">
      <p className="label label-moss">Print Shop</p>
      <h1>{found?.name ? `Thank you, ${found.name}.` : 'Thank you.'}</h1>
      <p>
        {found?.item ? <>Your order for the Kee Edition {found.item} is in.</> : <>Your order is in.</>}{' '}
        {found?.paid === false && 'Your payment is still going through; you’ll get a receipt once it clears. '}
        {found?.email && !found.test && <>Stripe is sending a receipt to {found.email}.</>}
      </p>
      {found?.test && <p className="label">Test mode: no card was charged and no receipt is sent.</p>}
      {settings?.turnaroundLine && <p>{settings.turnaroundLine}</p>}
      <p>
        Questions about your print? <Link href="/contact">Write to us</Link>.
        {settings?.returnsUrl && (
          <>
            {' '}
            Our <a href={settings.returnsUrl}>returns and refunds policy</a> is here.
          </>
        )}
      </p>
      <p>
        <Link href="/prints" className="text-link">
          Back to the Print Shop →
        </Link>
      </p>
    </div>
  )
}
