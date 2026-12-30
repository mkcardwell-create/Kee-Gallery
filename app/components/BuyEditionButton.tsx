'use client'

import { useState } from 'react'

import type { AvailabilityState } from '@/app/lib/checkout/stock'

// "Buy this print" for the current Kee Edition. Asks the server to set a copy
// aside, then sends the buyer to Stripe's checkout page. The server has the
// final say on whether a copy is left, since this page can be a minute old.
export function BuyEditionButton({
  editionId,
  state,
  label = 'Buy this print',
}: {
  editionId: string
  state: AvailabilityState
  label?: string
}) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  if (state === 'soldout') {
    return (
      <button type="button" className="shop-inquire shop-buy" disabled>
        Sold out
      </button>
    )
  }
  if (state === 'held') {
    return (
      <button type="button" className="shop-inquire shop-buy" disabled>
        Check back soon
      </button>
    )
  }

  async function buy() {
    setPending(true)
    setMessage('')
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ editionId }),
      })
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (res.ok && data.url) {
        window.location.assign(data.url)
        return // keep the button busy while the browser leaves
      }
      setMessage(data.error || 'Checkout couldn’t open just now. Please try again in a moment.')
    } catch {
      setMessage('Checkout couldn’t open just now. Please check your connection and try again.')
    }
    setPending(false)
  }

  return (
    <span className="shop-buy-wrap">
      <button type="button" className="shop-inquire shop-buy" onClick={buy} disabled={pending} aria-busy={pending}>
        {pending ? 'Opening checkout…' : label}
      </button>
      {message && (
        <span className="shop-buy-message" role="alert">
          {message}
        </span>
      )}
    </span>
  )
}
