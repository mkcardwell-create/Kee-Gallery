/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { PortableText, type PortableTextComponents } from 'next-sanity'

import { urlFor } from '@/sanity/lib/image'

const WIDTH = { column: 1100, wide: 1800, full: 2400 } as const

function Photo({ value, sizes }: { value: any; sizes?: string }) {
  if (!value?.asset) return null
  const layout: keyof typeof WIDTH = value.layout in WIDTH ? value.layout : 'wide'
  return (
    <figure className={`story-photo ${layout}`}>
      <img
        src={urlFor(value).width(WIDTH[layout]).auto('format').url()}
        alt={value.caption || ''}
        loading="lazy"
        sizes={sizes}
      />
      {value.caption && <figcaption>{value.caption}</figcaption>}
    </figure>
  )
}

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p>{children}</p>,
    h2: ({ children }) => <h2>{children}</h2>,
    blockquote: ({ children }) => <blockquote>{children}</blockquote>,
  },
  marks: {
    link: ({ children, value }) => {
      const href = typeof value?.href === 'string' ? value.href : ''
      const external = /^https?:\/\//.test(href) && !href.includes('kee.gallery')
      return (
        <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {children}
        </a>
      )
    },
  },
  types: {
    image: ({ value }) => <Photo value={value} />,
    photoRow: ({ value }) => {
      const images = (value?.images ?? []).filter((i: any) => i?.asset)
      if (!images.length) return null
      return (
        <figure className={`story-row n${Math.min(images.length, 4)}`}>
          <div>
            {images.map((img: any) => (
              <img key={img._key} src={urlFor(img).width(1100).auto('format').url()} alt="" loading="lazy" />
            ))}
          </div>
          {value.caption && <figcaption>{value.caption}</figcaption>}
        </figure>
      )
    },
  },
}

export default function EssayStory({ value }: { value: any[] }) {
  return (
    <div className="story">
      <PortableText value={value} components={components} />
    </div>
  )
}
