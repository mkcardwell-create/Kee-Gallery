import type { Metadata } from 'next'
import { PortableText } from 'next-sanity'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { siteSettingsQuery } from '@/sanity/lib/queries'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'About',
  description: 'About Michael Cardwell, photographer, Memphis.',
}

export default async function AboutPage() {
  const settings = await client.fetch(siteSettingsQuery)

  return (
    <section className="about">
      <div className="about-photo">
        {settings?.portrait?.asset && (
          <img src={urlFor(settings.portrait).width(1200).auto('format').url()} alt="Michael Cardwell" />
        )}
      </div>
      <div className="about-text">
        <p className="label label-moss">About</p>
        <h1>Michael Cardwell</h1>
        <div className="bio">
          {settings?.bio?.length ? (
            <PortableText value={settings.bio} />
          ) : (
            <p style={{ color: 'var(--faint)', fontStyle: 'italic' }}>A few words about Michael are coming soon.</p>
          )}
        </div>
        {settings?.email && (
          <p className="contact-line">
            <a href={`mailto:${settings.email}`} className="text-link">Get in touch →</a>
          </p>
        )}
      </div>
    </section>
  )
}
