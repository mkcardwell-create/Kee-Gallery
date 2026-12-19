import Link from 'next/link'
import { urlFor } from '@/sanity/lib/image'

/* eslint-disable @typescript-eslint/no-explicit-any */

// Width ÷ height, read from the Sanity asset reference
// (image-<hash>-<width>x<height>-<ext>). Undefined when it can't be read.
export function imageAspect(image: any): number | undefined {
  const ref: string | undefined = image?.asset?._ref
  const match = ref?.match(/-(\d+)x(\d+)-[a-z]+$/)
  if (!match) return undefined
  return Number(match[1]) / Number(match[2])
}

// Panoramas and other wide frames get a stacked layout so they can run full width.
export const isWideImage = (image: any) => (imageAspect(image) ?? 1) >= 1.6

// The Kee Edition photo is the thing being sold, so it is never cropped:
// it keeps its own proportions on every screen size.
// Pass href to make the photo itself a link (e.g. from the homepage to the Print Shop).
export function EditionPhoto({
  image,
  alt,
  width = 1600,
  href,
  linkLabel,
}: {
  image: any
  alt: string
  width?: number
  href?: string
  linkLabel?: string
}) {
  if (!image?.asset) return <div className="hero-photo edition-photo" />
  const aspect = imageAspect(image)
  const height = aspect ? Math.round(width / aspect) : undefined
  const img = (
    <img src={urlFor(image).width(width).auto('format').url()} alt={alt} width={width} height={height} />
  )
  return (
    <div className="hero-photo edition-photo">
      {href ? (
        <Link href={href} className="edition-photo-link" aria-label={linkLabel}>
          {img}
        </Link>
      ) : (
        img
      )}
    </div>
  )
}
