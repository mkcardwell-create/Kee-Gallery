import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { essayQuery, essaySlugsQuery } from '@/sanity/lib/queries'
import { titleCase } from '../../../components/site'
import EssayStory from './EssayStory'

export const revalidate = 60

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const slugs: string[] = await client.fetch(essaySlugsQuery)
  return slugs.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const essay = await client.fetch(essayQuery, { slug })
  if (!essay) return {}
  return {
    title: essay.title,
    description: essay.intro?.slice(0, 160),
    openGraph: essay.coverImage?.asset
      ? { images: [urlFor(essay.coverImage).width(1200).height(630).url()] }
      : undefined,
  }
}

export default async function EssayPage({ params }: Props) {
  const { slug } = await params
  const essay = await client.fetch(essayQuery, { slug })
  if (!essay) notFound()

  const details: [string, string | undefined][] = [
    ['Photographs', essay.photographer],
    ['Camera', essay.camera],
    ['Film', essay.film],
    ['Location', essay.location],
  ]

  return (
    <article>
      {essay.coverImage?.asset && (
        <div className="essay-cover">
          <img src={urlFor(essay.coverImage).width(2000).auto('format').url()} alt={essay.title} />
        </div>
      )}

      <header className="essay-head">
        <p className="label label-moss">
          {[titleCase(essay.category), essay.location].filter(Boolean).join(' · ')}
        </p>
        <h1>{essay.title}</h1>
        {essay.intro && <p className="essay-intro">{essay.intro}</p>}
      </header>

      {essay.body?.length > 0 && <EssayStory value={essay.body} />}

      {essay.images?.length > 0 && (
        <div className="essay-images">
          {essay.images.map((img: any) =>
            img?.asset ? (
              <figure key={img._key}>
                <img
                  src={urlFor(img).width(1800).auto('format').url()}
                  alt={img.caption || ''}
                  loading="lazy"
                />
                {img.caption && <figcaption>{img.caption}</figcaption>}
              </figure>
            ) : null,
          )}
        </div>
      )}

      {details.some(([, v]) => v) && (
        <dl className="plate">
          {details.map(([label, value]) =>
            value ? (
              <div key={label} style={{ display: 'contents' }}>
                <dt className="label">{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      )}

      <p style={{ textAlign: 'center', paddingBottom: '4rem' }}>
        <Link href="/essays" className="text-link">← All essays</Link>
      </p>
    </article>
  )
}
