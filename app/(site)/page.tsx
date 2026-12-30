import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { activeKeeEditionQuery, essaysQuery, latestDispatchesQuery, siteSettingsQuery } from '@/sanity/lib/queries'
import { PHOTOGRAPHER, formatDate, inquireHref, siteToday, titleCase } from '../components/site'
import { EditionPhoto, isWideImage } from '../components/EditionPhoto'
import { BuyEditionButton } from '../components/BuyEditionButton'
import { checkoutEnabled, checkoutMode } from '@/app/lib/checkout/config'
import { availability, availabilityShort, stockPrefixFor } from '@/app/lib/checkout/stock'

export const revalidate = 60

// What a Kee Edition is, shown on the homepage. Draft wording: edit freely.
const KEE_EDITION_NOTE =
  'Kee Editions are limited-run prints for sale: printed by hand, signed, and made in a small edition.'

const DEFAULT_QUOTE =
  "I shoot what I don't want to forget — the people, the places, the quiet between things."

export default async function Home() {
  const mode = checkoutMode()
  const checkout = checkoutEnabled()
  const [settings, dispatches, essays, keeEdition] = await Promise.all([
    client.fetch(siteSettingsQuery),
    client.fetch(latestDispatchesQuery, { start: 0, end: 3, today: siteToday() }),
    client.fetch(essaysQuery),
    client.fetch(activeKeeEditionQuery, { stockPrefix: stockPrefixFor(mode) }, { useCdn: !checkout }),
  ])
  // With checkout on, the count is worked out from sales and holds; before that it's the hand-typed number.
  const editionAvail =
    keeEdition && checkout && keeEdition.price && keeEdition.editionSize
      ? availability(keeEdition, keeEdition.stock, mode, Date.now())
      : null

  // Homepage photo: the one chosen in Studio, or else the newest dispatch.
  const latest = dispatches[0]
  const heroIsDispatch = !settings?.heroImage?.asset && Boolean(latest?.image?.asset)
  const heroImage = heroIsDispatch ? latest.image : settings?.heroImage
  const heroAlt = settings?.heroImage?.alt || `Photograph by ${PHOTOGRAPHER}`
  // A panorama can't fill the half-width hero box without losing most of the frame,
  // so it runs full width above the words instead.
  const heroWide = heroImage?.asset ? isWideImage(heroImage) : false

  return (
    <>
      <section className={`hero${heroWide ? ' hero-wide' : ''}`}>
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
        {heroIsDispatch ? (
          // The homepage photo is the newest dispatch: frame it and say so
          <div className="hero-photo hero-framed">
            <Link href="/dispatch" className="frame dispatch-frame" aria-label="The latest dispatch: see every dispatch">
              <div className="frame-head">
                <p className="label label-moss">The Latest Dispatch</p>
                {latest?.date && <p className="label">{formatDate(latest.date)}</p>}
              </div>
              <div className="frame-img">
                <img
                  src={urlFor(heroImage).width(heroWide ? 2400 : 1600).auto('format').url()}
                  alt={heroAlt}
                />
              </div>
              <div className="frame-foot">
                <span className="label label-moss">Every dispatch →</span>
              </div>
            </Link>
          </div>
        ) : (
          <div className="hero-photo hero-whole">
            {heroImage?.asset && (
              <img
                src={urlFor(heroImage).width(heroWide ? 2400 : 1600).auto('format').url()}
                alt={heroAlt}
              />
            )}
          </div>
        )}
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
                <div className={`card-img${isWideImage(essay.coverImage) ? ' wide' : ''}`}>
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

      {keeEdition && (
        <section className="home-frame-wrap">
          <div className="frame edition-frame">
            <div className="frame-head">
              <p className="label label-moss">Kee Edition</p>
              <Link href="/prints#kee-edition" className="label">Print Shop →</Link>
            </div>
            <p className="frame-note">{KEE_EDITION_NOTE}</p>
            <div className={`hero home-edition${isWideImage(keeEdition.image) ? ' edition-wide' : ''}`}>
              <EditionPhoto
                image={keeEdition.image}
                alt={keeEdition.title}
                width={isWideImage(keeEdition.image) ? 2400 : 1400}
                href="/prints#kee-edition"
                linkLabel={`${keeEdition.title}: see this Kee Edition in the Print Shop`}
              />
              <div className="hero-text">
                <div>
                  <p className="label label-moss">Available now</p>
                  <h2 style={{ fontSize: 'clamp(2rem,3.5vw,3rem)', fontWeight: 400, marginTop: '1rem' }}>
                    <Link href="/prints#kee-edition" className="edition-title-link">
                      {keeEdition.title}
                    </Link>
                  </h2>
                  <p style={{ color: 'var(--muted)', fontStyle: 'italic', marginTop: '1rem' }}>
                    {[keeEdition.camera, keeEdition.film, keeEdition.format].filter(Boolean).join(' · ')}
                    {keeEdition.editionSize ? ` · Edition of ${keeEdition.editionSize}` : ''}
                    {editionAvail
                      ? ` (${availabilityShort(editionAvail)})`
                      : typeof keeEdition.editionRemaining === 'number'
                        ? ` (${keeEdition.editionRemaining} remaining)`
                        : ''}
                  </p>
                </div>
                <div>
                  {keeEdition.price && (
                    <p style={{ fontSize: '2rem', fontStyle: 'italic' }}>${keeEdition.price}</p>
                  )}
                  <div className="edition-actions">
                    {editionAvail ? (
                      <BuyEditionButton editionId={keeEdition._id} state={editionAvail.state} />
                    ) : (
                      <Link
                        href={inquireHref(`Kee Edition: ${keeEdition.title}`)}
                        className="shop-inquire"
                      >
                        Buy this print
                      </Link>
                    )}
                    <Link href="/prints#kee-edition" className="text-link">
                      Details in the Print Shop →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Dispatch</h2>
          <Link href="/dispatch" className="label">Every dispatch →</Link>
        </div>
        {dispatches.length > 0 ? (
          <div className="dispatch-strip">
            {dispatches.map((d: any) => (
              <Link key={d._id} href="/dispatch" className="card">
                <div className={`card-img${isWideImage(d.image) ? ' wide' : ''}`}>
                  {isWideImage(d.image) ? (
                    // Whole panorama, never cut down to 4:3
                    <img src={urlFor(d.image).width(1400).auto('format').url()} alt="" />
                  ) : (
                    <img src={urlFor(d.image).width(900).height(675).auto('format').url()} alt="" />
                  )}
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

    </>
  )
}
