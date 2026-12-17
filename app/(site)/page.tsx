import Link from 'next/link'
import { groq } from 'next-sanity'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { essaysQuery, latestDispatchesQuery, siteSettingsQuery } from '@/sanity/lib/queries'
import { PHOTOGRAPHER, SHOP_OPEN, formatDate, siteToday, titleCase } from '../components/site'

export const revalidate = 60

const DEFAULT_QUOTE =
  "I shoot what I don't want to forget — the people, the places, the quiet between things."

const keeEditionQuery = groq`*[_type == "keeEdition" && active == true][0] {
  _id, title, month, price, editionSize, editionRemaining, camera, film, format, image
}`

export default async function Home() {
  const [settings, dispatches, essays, keeEdition] = await Promise.all([
    client.fetch(siteSettingsQuery),
    client.fetch(latestDispatchesQuery, { start: 0, end: 3, today: siteToday() }),
    client.fetch(essaysQuery),
    SHOP_OPEN ? client.fetch(keeEditionQuery) : Promise.resolve(null),
  ])

  // Homepage photo: the one chosen in Studio, or else the newest dispatch.
  const heroImage = settings?.heroImage?.asset ? settings.heroImage : dispatches[0]?.image
  const heroAlt = settings?.heroImage?.alt || `Photograph by ${PHOTOGRAPHER}`

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <div>
            <p className="label label-moss">Ongoing — Memphis &amp; beyond</p>
            <h1>
              <span className="label" style={{ display: 'block', marginBottom: '0.6rem' }}>
                photographs &amp; stories
              </span>
              Where the
              <br />
              <em>light</em>
              <br />
              sits still.
            </h1>
          </div>
          <div>
            <p className="hero-quote">&ldquo;{settings?.heroQuote || DEFAULT_QUOTE}&rdquo;</p>
            <p style={{ fontSize: '1.3rem', fontStyle: 'italic', marginTop: '1rem' }}>— {PHOTOGRAPHER}</p>
            <Link href="/essays" className="text-link">
              Browse the essays →
            </Link>
          </div>
        </div>
        <div className="hero-photo">
          {heroImage?.asset && (
            <img
              src={urlFor(heroImage).width(1600).auto('format').url()}
              alt={heroAlt}
            />
          )}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h2>Essays</h2>
          <Link href="/essays" className="label">All essays →</Link>
        </div>
        {essays.length > 0 ? (
          <div className="card-grid">
            {essays.slice(0, 3).map((essay: any) => (
              <Link key={essay._id} href={`/essays/${essay.slug.current}`} className="card">
                <div className="card-img">
                  {essay.coverImage?.asset && (
                    <img src={urlFor(essay.coverImage).width(900).auto('format').url()} alt={essay.title} />
                  )}
                </div>
                <div className="card-body">
                  <p className="label label-moss">
                    {[titleCase(essay.category), essay.location].filter(Boolean).join(' · ')}
                  </p>
                  <h3>{essay.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="empty">The first essays are on their way.</p>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Dispatch</h2>
          <Link href="/dispatch" className="label">Every dispatch →</Link>
        </div>
        {dispatches.length > 0 ? (
          <div className="dispatch-strip">
            {dispatches.map((d: any) => (
              <Link key={d._id} href="/dispatch" className="card">
                <div className="card-img">
                  <img src={urlFor(d.image).width(900).height(675).auto('format').url()} alt="" />
                </div>
                <div className="card-body">
                  <p className="label">{formatDate(d.date)}</p>
                  <p style={{ marginTop: '0.5rem' }}>{d.thought}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="empty">A photograph a day, starting soon.</p>
        )}
      </section>

      {SHOP_OPEN && keeEdition && (
        <section className="hero" style={{ minHeight: 500 }}>
          <div className="hero-photo">
            {keeEdition.image?.asset && (
              <img src={urlFor(keeEdition.image).width(1400).auto('format').url()} alt={keeEdition.title} />
            )}
          </div>
          <div className="hero-text" style={{ borderRight: 'none', borderLeft: '2px solid var(--rule)' }}>
            <div>
              <p className="label label-moss">Kee Edition — {keeEdition.month}</p>
              <h2 style={{ fontSize: 'clamp(2rem,3.5vw,3rem)', fontWeight: 400, marginTop: '1rem' }}>
                {keeEdition.title}
              </h2>
              <p style={{ color: 'var(--muted)', fontStyle: 'italic', marginTop: '1rem' }}>
                {[keeEdition.camera, keeEdition.film, keeEdition.format].filter(Boolean).join(' · ')}
                {keeEdition.editionSize ? ` · Edition of ${keeEdition.editionSize}` : ''}
                {typeof keeEdition.editionRemaining === 'number'
                  ? ` (${keeEdition.editionRemaining} remaining)`
                  : ''}
              </p>
            </div>
            <div>
              {keeEdition.price && (
                <p style={{ fontSize: '2rem', fontStyle: 'italic' }}>${keeEdition.price}</p>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
