// MailerLite signup. Set MAILERLITE_FORM_ACTION in Vercel to the action address
// from the embedded form's HTML code in MailerLite (Forms > Embedded forms >
// your form > Overview > HTML tab, the <form action="..."> value).
// Until it is set, the signup box stays hidden and /newsletter says it is on its way.

export function mailerliteAction(): string | null {
  const raw = process.env.MAILERLITE_FORM_ACTION?.trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    const host = url.hostname.toLowerCase()
    if (url.protocol !== 'https:') return null
    if (host !== 'mailerlite.com' && !host.endsWith('.mailerlite.com')) return null
    return url.toString()
  } catch {
    return null
  }
}
