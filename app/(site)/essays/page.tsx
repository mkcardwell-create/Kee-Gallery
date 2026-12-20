import type { Metadata } from 'next'
import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { isWideImage } from '../../components/EditionPhoto'
import { essaysQuery } from '@/sanity/lib/queries'
import { titleCase } from '../../components/site'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Essays',
  description: 'Photo essays from Kee Gallery.',
}

export default async function EssaysPage() {
  const essays = await client.fetch(essaysQuery)

  return (
    <>
      <div className="page-intro">
        <p className="label label-moss">Essays</p>
        <h1>Photographs, in sequence.</h1>
      </div>
      {essays.length > 0 ? (
        <div className="card-grid">
          {essays.map((essay: any) => (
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
    </>
  )
}
