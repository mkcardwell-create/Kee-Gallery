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

const CASSIE_BIO = [
  'Cassie Cardwell has been a full-time photographer for more than ten years. The work is candid and unposed, made to hold the connection, warmth and emotion between people. Most of it documents families, a snapshot of their lives’ most cherished moments.',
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
        <div className="bio" style={{ marginTop: '3.5rem', paddingTop: '2.5rem', borderTop: '1px solid var(--rule)' }}>
          <h2 style={{ fontSize: '1.9rem', fontWeight: 400, fontStyle: 'italic', marginBottom: '1.25rem' }}>Cassie Cardwell</h2>
          {CASSIE_BIO.map((para) => <p key={para.slice(0, 24)}>{para}</p>)}
          <p>
            Cassie and Michael&rsquo;s wedding and family portrait work can be found at{' '}
            <a href="https://www.thewarmtharoundyou.com" target="_blank" rel="noopener noreferrer">The Warmth Around You</a>.
          </p>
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
