import type { Metadata } from 'next'
import NewsletterSignup from '@/app/components/NewsletterSignup'
import { mailerliteAction } from '@/app/components/newsletter'

export const metadata: Metadata = {
  title: 'Newsletter',
  description: 'New photographs, essays and prints from Kee Gallery, sent now and then.',
}

export default function NewsletterPage() {
  const open = Boolean(mailerliteAction())
  return (
    <>
      <div className="page-intro">
        <p className="label label-moss">Newsletter</p>
        <h1>Letters from the gallery</h1>
        <p>
          New photographs, the stories behind them and first word on prints, sent now and then.
          No more than that.
        </p>
      </div>
      <section className="contact">
        {open ? (
          <NewsletterSignup />
        ) : (
          <p className="empty" style={{ padding: 0 }}>
            The newsletter is on its way.
          </p>
        )}
      </section>
    </>
  )
}
