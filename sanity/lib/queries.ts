import { groq } from 'next-sanity'

export const siteSettingsQuery = groq`*[_id == "siteSettings"][0]{
  heroImage, heroQuote, portrait, bio, instagram, email
}`

export const latestDispatchesQuery = groq`*[_type == "dispatch" && defined(image) && date <= $today] | order(date desc, _createdAt desc) [$start...$end] {
  _id, thought, date, image, imageOrientation
}`

export const dispatchCountQuery = groq`count(*[_type == "dispatch" && defined(image) && date <= $today])`

export const essaysQuery = groq`*[_type == "essay" && defined(slug.current)] | order(featured desc, _createdAt desc) {
  _id, title, slug, category, location, intro, coverImage
}`

export const essayQuery = groq`*[_type == "essay" && slug.current == $slug][0] {
  _id, title, slug, category, location, photographer, camera, film, intro, coverImage, images
}`

export const essaySlugsQuery = groq`*[_type == "essay" && defined(slug.current)].slug.current`
