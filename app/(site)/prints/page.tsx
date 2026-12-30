import type { Metadata } from 'next'
import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { shopQuery } from '@/sanity/lib/queries'
import { inquireHref } from '../../components/site'
import { EditionPhoto, isWideImage } from '../../components/EditionPhoto'
import { BuyEditionButton } from '../../components/BuyEditionButton'
import { checkoutEnabled, checkoutMode } from '@/app/lib/checkout/config'
import { availability, availabilityText, stockPrefixFor, type CheckoutMode } from '@/app/lib/checkout/stock'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Print Shop',
  description: 'Signed photographic prints from Kee Gallery, including limited-run Kee Editions.',
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Shop = { edition: any; pastEditions: any[]; drops: any[]; prints: any[] }

const join = (...parts: unknown[]) => parts.filter(Boolean).join(' · ')

function remainingText(size?: number, remaining?: number) {
  if (!size) return ''
  if (typeof remaining === 'number') return remaining > 0 ? `${remaining} of ${size} remaining` : `Edition of ${size} · sold out`
  return `Edition of ${size}`
}

function Inquire({ what, label = 'Inquire' }: { what: string; label?: string }) {
  return (
    <Link className="shop-inquire" href={inquireHref(what)}>
      {label}
    </Link>
  )
}

export default async function PrintShopPage() {
  const mode = checkoutMode()
  const checkout = checkoutEnabled()
  // With checkout on, read the count fresh rather than from the CDN.
  const { edition, pastEditions, drops, prints }: Shop = await client.fetch(
    shopQuery,
    { stockPrefix: stockPrefixFor(mode) },
    { useCdn: !checkout },
  )
  const empty = !edition && !pastEditions.length && !drops.length && !prints.length

  return (
    <>
      <div className="page-intro">
        <p className="label label-moss">Print Shop</p>
        <h1>Prints, made by hand.</h1>
        <p>
          Every print is made to order and signed. Ask about any photograph here and we’ll write back with sizes,
          availability and price.
        </p>
      </div>

      {empty && <p className="empty">The print shop opens soon.</p>}

      {edition && <KeeEditionFeature edition={edition} checkout={checkout} mode={mode} />}

      {drops.length > 0 && (
        <section id="drops">
          <div className="section-head">
            <h2>$1 More</h2>
            <span className="label">{drops.filter((d) => !d.sold).length} available</span>
          </div>
          <div className="shop-grid">
            {drops.map((d) => (
              <article key={d._id} className={`shop-card${d.sold ? ' sold' : ''}`}>
                <ShopImage image={d.image} alt={d.title} />
                <div className="shop-card-body">
                  <h3>{d.title}</h3>
                  <p className="shop-meta">
                    {join(d.format, d.paper, d.signed && 'Signed', d.shipsWithin && `Ships within ${d.shipsWithin}`)}
                  </p>
                  {d.rollNumber && <p className="label">{d.rollNumber}</p>}
                  {d.sold ? <p className="shop-sold label">Sold</p> : <Inquire what={`$1 More: ${d.title}`} />}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {prints.length > 0 && (
        <section id="prints">
          <div className="section-head">
            <h2>Prints</h2>
            <span className="label">
              {prints.length} photograph{prints.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="shop-grid">
            {prints.map((p) => {
              const limited = p.editionType === 'limited'
              const soldOut = limited && p.editionRemaining === 0
              return (
                <article key={p._id} className={`shop-card${soldOut ? ' sold' : ''}`}>
                  <ShopImage image={p.image} alt={p.title} />
                  <div className="shop-card-body">
                    <h3>{p.title}</h3>
                    {p.price && <p className="shop-price">{p.price}</p>}
                    <p className="shop-meta">
                      {join(
                        limited ? remainingText(p.editionSize, p.editionRemaining) || 'Limited edition' : 'Open edition',
                        p.paper,
                        p.format,
                      )}
                    </p>
                    {(p.camera || p.film) && <p className="label">{join(p.camera, p.film)}</p>}
                    {soldOut ? <p className="shop-sold label">Sold out</p> : <Inquire what={p.title} />}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {pastEditions.length > 0 && (
        <section id="past-editions">
          <div className="section-head">
            <h2>Earlier Kee Editions</h2>
          </div>
          <div className="shop-grid">
            {pastEditions.map((e) => {
              const soldOut = e.editionRemaining === 0
              return (
                <article key={e._id} className="shop-card">
                  <ShopImage image={e.image} alt={e.title} />
                  <div className="shop-card-body">
                    <p className="label label-moss">Kee Edition · {e.month}</p>
                    <h3>{e.title}</h3>
                    <p className="shop-meta">
                      {soldOut && e.secondEditionSize
                        ? `First edition sold out · second edition of ${e.secondEditionSize}`
                        : remainingText(e.editionSize, e.editionRemaining)}
                    </p>
                    <Inquire what={`Kee Edition (${e.month}): ${e.title}`} />
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {!empty && (
        <section className="shop-note">
          <p>
            Looking for a photograph you saw in a Dispatch or an essay? Most can be printed.{' '}
            <Link href={inquireHref('A photograph from the site')}>Ask about it</Link>.
          </p>
        </section>
      )}
    </>
  )
}

function ShopImage({ image, alt }: { image: any; alt: string }) {
  return (
    <div className="shop-card-img">
      {image?.asset && <img src={urlFor(image).width(900).auto('format').url()} alt={alt} loading="lazy" />}
    </div>
  )
}

function KeeEditionFeature({ edition: e, checkout, mode }: { edition: any; checkout: boolean; mode: CheckoutMode }) {
  // With checkout on, the count is worked out from sales and holds; before that it's the hand-typed number.
  const avail = checkout && e.price && e.editionSize ? availability(e, e.stock, mode, Date.now()) : null
  const soldOut = avail ? avail.state === 'soldout' : e.editionRemaining === 0
  const details: [string, string | undefined][] = [
    ['Camera', e.camera],
    ['Lens', e.lens],
    ['Film', e.film],
    ['Developed', e.developed],
    ['Location', e.location],
    ['Print', join(e.format, e.paper)],
  ]
  return (
    <section id="kee-edition" className={`hero kee-edition${isWideImage(e.image) ? ' edition-wide' : ''}`}>
      <EditionPhoto image={e.image} alt={e.title} width={isWideImage(e.image) ? 2400 : 1600} />
      <div className="hero-text">
        <div>
          <p className="label label-moss">
            <span className="brand-dot" aria-hidden="true" style={{ marginLeft: 0, marginRight: '0.5rem' }} />
            Current Kee Edition
          </p>
          <h2 className="kee-edition-title">{e.title}</h2>
          {e.story && (
            <div className="kee-edition-story">
              {String(e.story)
                .split(/\n\s*\n/)
                .map((para: string) => para.trim())
                .filter(Boolean)
                .map((para: string, i: number) => (
                  <p key={i}>{para}</p>
                ))}
            </div>
          )}
          {e.quote && <p className="hero-quote">{e.quote}</p>}
          <dl className="kee-edition-details">
            {details
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="label">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </div>
        <div>
          {e.price && <p className="kee-edition-price">${e.price}</p>}
          <p className="label">
            {soldOut && e.secondEditionSize
              ? `Sold out · a second edition of ${e.secondEditionSize} is available`
              : avail
                ? availabilityText(avail)
                : remainingText(e.editionSize, e.editionRemaining)}
          </p>
          {avail ? (
            <BuyEditionButton editionId={e._id} state={avail.state} />
          ) : (
            <Inquire what={`Kee Edition: ${e.title}`} label="Buy this print" />
          )}
          {e.photographerBio && <p className="kee-edition-bio">{e.photographerBio}</p>}
        </div>
      </div>
    </section>
  )
}
