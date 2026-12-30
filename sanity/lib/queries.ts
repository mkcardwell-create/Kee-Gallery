import { groq } from 'next-sanity'

export const siteSettingsQuery = groq`*[_id == "siteSettings"][0]{
  heroImage, heroQuote, portrait, contactImage, bio, instagram, email
}`

export const latestDispatchesQuery = groq`*[_type == "dispatch" && defined(image) && date <= $today] | order(date desc, _createdAt desc) [$start...$end] {
  _id, thought, date, image, imageOrientation
}`

export const dispatchCountQuery = groq`count(*[_type == "dispatch" && defined(image) && date <= $today])`

export const essaysQuery = groq`*[_type == "essay" && defined(slug.current)] | order(featured desc, _createdAt desc) {
  _id, title, slug, category, location, intro, coverImage
}`

export const essayQuery = groq`*[_type == "essay" && slug.current == $slug][0] {
  _id, title, slug, category, location, photographer, camera, film, intro, coverImage, body, images
}`

export const essaySlugsQuery = groq`*[_type == "essay" && defined(slug.current)].slug.current`

// ---- Print Shop ----
// Only published documents are visible to the site, so drafts never show here.

// $stockPrefix is "stock-" (live) or "stock-test-" (test): see app/lib/checkout/stock.ts.
export const activeKeeEditionQuery = groq`*[_type == "keeEdition" && active == true && defined(image)] | order(_updatedAt desc)[0] {
  _id, title, month, image, story, quote, camera, lens, film, developed, location, format, paper,
  price, editionSize, editionRemaining, secondEditionSize, photographerBio,
  "stock": *[_id == $stockPrefix + ^._id][0]{ sold, holds }
}`

export const shopQuery = groq`{
  "edition": *[_type == "keeEdition" && active == true && defined(image)] | order(_updatedAt desc)[0] {
    _id, title, month, image, story, quote, camera, lens, film, developed, location, format, paper,
    price, editionSize, editionRemaining, secondEditionSize, photographerBio,
    "stock": *[_id == $stockPrefix + ^._id][0]{ sold, holds }
  },
  "pastEditions": *[_type == "keeEdition" && active != true && defined(image)] | order(_createdAt desc) {
    _id, title, month, image, price, editionSize, editionRemaining, secondEditionSize
  },
  "drops": *[_type == "drop" && defined(image)] | order(sold asc, order asc, _createdAt asc) {
    _id, title, image, rollNumber, format, paper, signed, shipsWithin, sold
  },
  "prints": *[_type == "print" && defined(image) && featured != false] | order(_createdAt desc) {
    _id, title, slug, image, price, editionType, editionSize, editionRemaining, camera, film, paper, format
  }
}`

// True once anything for sale is published; the menu shows "Print Shop" from then on.
export const shopOpenQuery = groq`count(*[_type in ["keeEdition", "drop", "print"] && defined(image)]) > 0`
