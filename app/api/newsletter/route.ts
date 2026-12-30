/* eslint-disable @typescript-eslint/no-explicit-any */
import { groq } from 'next-sanity'

import { client } from '@/sanity/lib/client'
import { urlFor } from '@/sanity/lib/image'
import { siteToday } from '@/app/components/site'
import { checkoutEnabled, checkoutMode } from '@/app/lib/checkout/config'
import { availability, availabilityText, stockPrefixFor } from '@/app/lib/checkout/stock'

// Read-only feed of what's new on the site, used to fill the newsletter.
// Only published content is visible to this client, so drafts never appear.
export const revalidate = 300

const SITE = 'https://www.kee.gallery'

const query = groq`{
  "dispatches": *[_type == "dispatch" && defined(image) && date <= $today] | order(date desc, _createdAt desc)[0...6] {
    _id, date, thought, image, imageOrientation
  },
  "essay": *[_type == "essay" && defined(slug.current)] | order(_createdAt desc)[0] {
    title, "slug": slug.current, location, intro, coverImage, "imageCount": count(body[_type == "image"]) + count(body[_type == "photoRow"].images[]) + coalesce(count(images), 0)
  },
  "edition": *[_type == "keeEdition" && active == true && defined(image)] | order(_updatedAt desc)[0] {
    _id, title, month, image, quote, price, editionSize, editionRemaining,
    "stock": *[_id == $stockPrefix + ^._id][0]{ sold, holds }
  },
  "drops": *[_type == "drop" && defined(image) && sold != true] | order(order asc, _createdAt asc)[0...3] {
    _id, title, image, format
  },
  "prints": *[_type == "print" && defined(image) && featured != false] | order(_createdAt desc)[0...4] {
    _id, title, image, price, editionType, editionSize, editionRemaining
  }
}`

// Email clients handle JPEG best, at a width that stays sharp on retina screens.
const img = (source: unknown, width = 1200) =>
  source ? urlFor(source as never).width(width).format('jpg').quality(80).url() : null

export async function GET() {
  const mode = checkoutMode()
  const d = await client.fetch(query, { today: siteToday(), stockPrefix: stockPrefixFor(mode) })
  // With checkout on, the count comes from sales; before that, nothing changes here.
  const editionCount =
    d.edition && checkoutEnabled() ? availabilityText(availability(d.edition, d.edition.stock, mode, Date.now())) : ''

  const shop = [
    ...(d.edition
      ? [
          {
            kind: 'Kee Edition',
            title: d.edition.title,
            detail: [d.edition.month, editionCount || (d.edition.editionSize && `Edition of ${d.edition.editionSize}`)]
              .filter(Boolean)
              .join(' · '),
            price: d.edition.price ? `$${d.edition.price}` : '',
            quote: d.edition.quote || '',
            image: img(d.edition.image),
            url: `${SITE}/prints#kee-edition`,
          },
        ]
      : []),
    ...d.drops.map((x: any) => ({
      kind: '$1 More',
      title: x.title,
      detail: x.format || '',
      price: '',
      image: img(x.image, 800),
      url: `${SITE}/prints#drops`,
    })),
    ...d.prints.map((x: any) => ({
      kind: 'Print',
      title: x.title,
      detail: x.editionType === 'limited' && x.editionSize ? `Limited edition of ${x.editionSize}` : 'Open edition',
      price: x.price || '',
      image: img(x.image, 800),
      url: `${SITE}/prints#prints`,
    })),
  ]

  return Response.json(
    {
      site: SITE,
      generatedAt: new Date().toISOString(),
      dispatches: d.dispatches.map((x: any) => ({
        id: x._id,
        date: x.date,
        thought: x.thought || '',
        orientation: x.imageOrientation || 'landscape',
        image: img(x.image),
        url: `${SITE}/dispatch#${x._id}`,
      })),
      essay: d.essay
        ? {
            title: d.essay.title,
            location: d.essay.location || '',
            intro: d.essay.intro || '',
            photos: d.essay.imageCount || 0,
            image: img(d.essay.coverImage),
            url: `${SITE}/essays/${d.essay.slug}`,
          }
        : null,
      shop,
    },
    { headers: { 'Access-Control-Allow-Origin': '*' } },
  )
}
