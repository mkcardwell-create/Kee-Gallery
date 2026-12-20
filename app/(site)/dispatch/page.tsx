import type { Metadata } from 'next'
import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { dispatchCountQuery, latestDispatchesQuery } from '@/sanity/lib/queries'
import { formatDate, siteToday } from '../../components/site'
import { isWideImage } from '../../components/EditionPhoto'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Dispatch',
  description: 'A photograph a day, with a few words.',
}

const PER_PAGE = 20

export default async function DispatchPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number.parseInt(pageParam || '1', 10) || 1)
  const start = (page - 1) * PER_PAGE

  const today = siteToday()
  const [dispatches, total] = await Promise.all([
    client.fetch(latestDispatchesQuery, { start, end: start + PER_PAGE, today }),
    client.fetch(dispatchCountQuery, { today }),
  ])
  const hasOlder = start + PER_PAGE < total

  return (
    <>
      <div className="page-intro">
        <p className="label label-moss">Dispatch</p>
        <h1>A photograph a day.</h1>
        <p>Something seen, and a few words about it. Newest first.</p>
      </div>

      <div className="dispatch-list">
        {dispatches.length === 0 && <p className="empty">The first dispatch is coming soon.</p>}
        {dispatches.map((d: any) => {
          // Panoramas break out of the reading column so they show at a real size.
          const wide = isWideImage(d.image)
          return (
          <article
            key={d._id}
            id={d._id}
            className={`dispatch${wide ? ' wide' : d.imageOrientation === 'portrait' ? ' portrait' : ''}`}
          >
            <img
              src={urlFor(d.image).width(wide ? 2400 : 1400).auto('format').url()}
              alt=""
              loading="lazy"
            />
            <div className="dispatch-meta">
              <p className="label">{formatDate(d.date)}</p>
              <p className="dispatch-thought">{d.thought}</p>
            </div>
          </article>
          )
        })}

        {(page > 1 || hasOlder) && (
          <nav className="pager" aria-label="More dispatches">
            {page > 1 ? (
              <Link className="text-link" href={page === 2 ? '/dispatch' : `/dispatch?page=${page - 1}`}>
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            {hasOlder && (
              <Link className="text-link" href={`/dispatch?page=${page + 1}`}>
                Older →
              </Link>
            )}
          </nav>
        )}
      </div>
    </>
  )
}
