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

// Used until a bio is written in Studio (Homepage & About).
const DEFAULT_BIO = [
  'Michael Cardwell has been making photographs for twenty years, most of them in and around Memphis. The work moves between two kinds of patience: the stillness a landscape asks for, and the trust a portrait needs. Michael shoots on film and digital, depending on the light.',
  '“I make photographs the way some people write letters,” Michael says, “to say something true about a place or a person before the moment disappears.”',
  'Kee Gallery takes its name from Michael’s middle name, given in honor of a grandfather who came to the United States from China in the early 1970s.',
]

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
            DEFAULT_BIO.map((para) => <p key={para.slice(0, 24)}>{para}</p>)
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
