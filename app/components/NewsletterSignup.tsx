'use client'

import { useState } from 'react'

export default function NewsletterSignup({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setState('sending')
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), website: data.get('website') }),
      })
      const body = await res.json().catch(() => ({}))
      if (res.ok && body.ok) {
        setState('done')
      } else {
        setError(body.error || 'Something went wrong. Please try again.')
        setState('error')
      }
    } catch {
      setError('Something went wrong. Please try again.')
      setState('error')
    }
  }

  if (state === 'done') {
    return <p className="signup-done">Thank you. Check your inbox to confirm.</p>
  }

  return (
    <form className={compact ? 'signup signup-compact' : 'signup'} onSubmit={onSubmit}>
      <label>
        <span className="label">{compact ? 'The newsletter' : 'Email'}</span>
        <span className="signup-row">
          <input type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
          <button type="submit" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending' : 'Sign up'}
          </button>
        </span>
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="contact-trap" aria-hidden="true" />
      {state === 'error' && <p className="signup-error">{error}</p>}
    </form>
  )
}
