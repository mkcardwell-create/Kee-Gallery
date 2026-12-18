import type { Metadata } from 'next'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { siteSettingsQuery } from '@/sanity/lib/queries'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with Kee Gallery about prints, Kee Editions or anything else.',
}

// The Formspree form ID (the part after formspree.io/f/). Set FORMSPREE_FORM_ID in Vercel.
const FORM_ID = process.env.FORMSPREE_FORM_ID?.trim()
const formAction = FORM_ID && /^[A-Za-z0-9]+$/.test(FORM_ID) ? `https://formspree.io/f/${FORM_ID}` : null

const TOPICS = [
  { value: 'General', label: 'Just saying hello' },
  { value: 'Print inquiry', label: 'A print or Kee Edition' },
  { value: 'Commission or collaboration', label: 'A commission or collaboration' },
]

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; print?: string }>
}) {
  const [{ topic, print }, settings] = await Promise.all([searchParams, client.fetch(siteSettingsQuery)])
  const preset = topic === 'print' || print ? 'Print inquiry' : 'General'
  // From an "Inquire" button in the Print Shop: name the print so the message arrives with it.
  const printName = print?.slice(0, 200).trim()

  return (
    <>
      <div className="page-intro">
        <p className="label label-moss">Contact</p>
        <h1>Get in touch</h1>
        <p>
          Questions about a photograph, a print or a Kee Edition all come here. Prints are made by
          inquiry, so tell us which image caught your eye and we’ll write back.
        </p>
      </div>

      {settings?.contactImage?.asset && (
        <figure className="contact-photo">
          <img
            src={urlFor(settings.contactImage).width(1600).auto('format').url()}
            alt={settings.contactImage.alt || ''}
          />
        </figure>
      )}

      <section className="contact">
        {formAction ? (
          <form className="contact-form" action={formAction} method="POST">
            <label>
              <span className="label">Name</span>
              <input type="text" name="name" autoComplete="name" required />
            </label>
            <label>
              <span className="label">Email</span>
              <input type="email" name="email" autoComplete="email" required />
            </label>
            <label>
              <span className="label">About</span>
              <select name="topic" defaultValue={preset}>
                {TOPICS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Message</span>
              <textarea
                name="message"
                rows={7}
                required
                defaultValue={printName ? `I'd like to ask about “${printName}”.\n\n` : undefined}
              />
            </label>
            {/* Formspree drops anything that fills this hidden field, which keeps out most spam bots. */}
            <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="contact-trap" aria-hidden="true" />
            {printName && <input type="hidden" name="print" value={printName} />}
            <input
              type="hidden"
              name="_subject"
              value={printName ? `Print inquiry: ${printName}` : 'New message from kee.gallery'}
            />
            <button type="submit">Send</button>
          </form>
        ) : (
          <p className="empty" style={{ padding: 0 }}>
            The contact form is on its way.
            {settings?.email && (
              <>
                {' '}
                Until then, write to <a href={`mailto:${settings.email}`}>{settings.email}</a>.
              </>
            )}
          </p>
        )}
      </section>
    </>
  )
}
