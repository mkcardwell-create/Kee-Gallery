import { mailerliteAction } from '@/app/components/newsletter'

// Takes an email from the site's signup box and passes it to the MailerLite form.
// MailerLite then sends its own confirmation email if double opt-in is on.
export async function POST(request: Request) {
  const action = mailerliteAction()
  if (!action) return Response.json({ ok: false, error: 'Signup is not open yet.' }, { status: 503 })

  let email = ''
  let trap = ''
  try {
    const body = await request.json()
    email = String(body?.email ?? '').trim().slice(0, 254)
    trap = String(body?.website ?? '')
  } catch {
    return Response.json({ ok: false, error: 'Something went wrong. Please try again.' }, { status: 400 })
  }
  // Bots fill the hidden field; quietly accept and drop them.
  if (trap) return Response.json({ ok: true })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: 'That email address doesn’t look right.' }, { status: 400 })
  }

  const form = new URLSearchParams()
  form.set('fields[email]', email)
  form.set('ml-submit', '1')
  form.set('anticsrf', 'true')

  try {
    const res = await fetch(action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form,
      cache: 'no-store',
    })
    const data = await res.json().catch(() => null)
    if (res.ok && data?.success !== false) return Response.json({ ok: true })
    console.error('MailerLite signup failed', res.status, JSON.stringify(data).slice(0, 500))
  } catch (err) {
    console.error('MailerLite signup error', err)
  }
  return Response.json({ ok: false, error: 'Something went wrong. Please try again.' }, { status: 502 })
}
