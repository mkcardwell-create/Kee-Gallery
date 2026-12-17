import { timingSafeEqual } from 'node:crypto'

import { writeClient } from '@/sanity/lib/writeClient'
import { urlFor } from '@/sanity/lib/image'
import { siteToday } from '@/app/components/site'
import { isUploadType, UPLOAD_TYPES, type UploadType } from '@/app/upload/types'

export const runtime = 'nodejs'
export const maxDuration = 60

const PASSCODE_HEADER = 'x-upload-passcode'

function authorize(request: Request): Response | null {
  const expected = process.env.UPLOAD_PASSCODE
  if (!expected || !process.env.SANITY_API_WRITE_TOKEN) {
    return Response.json(
      { error: 'Uploads are not set up: add UPLOAD_PASSCODE and SANITY_API_WRITE_TOKEN to the environment.' },
      { status: 503 },
    )
  }
  const given = Buffer.from(request.headers.get(PASSCODE_HEADER) ?? '')
  const want = Buffer.from(expected)
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return Response.json({ error: 'Wrong passcode.' }, { status: 401 })
  }
  return null
}

const key = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12)

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
}

function titleFromFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Untitled'
}

function str(form: FormData, name: string) {
  const v = form.get(name)
  return typeof v === 'string' ? v.trim() : ''
}

/**
 * GET /api/upload?type=essay      list existing essays/projects that images can be added to
 * GET /api/upload?queue=dispatch  the dispatch queue: how many are waiting and the next free day
 */
export async function GET(request: Request) {
  const denied = authorize(request)
  if (denied) return denied

  const params = new URL(request.url).searchParams
  if (params.get('queue') === 'dispatch') return Response.json(await dispatchQueue())
  if (params.get('queue') === 'list') return Response.json({ items: await queueItems() })

  const type = params.get('type')
  if (!isUploadType(type) || !UPLOAD_TYPES[type].collection) {
    return Response.json({ error: 'Unknown collection type.' }, { status: 400 })
  }

  // Drafts and published docs both come back; keep one row per document, preferring the draft.
  const docs = await writeClient.fetch<{ _id: string; title?: string; _updatedAt: string }[]>(
    `*[_type == $type] | order(_updatedAt desc) [0...200] { _id, title, _updatedAt }`,
    { type },
    { perspective: 'raw' },
  )
  const byId = new Map<string, { id: string; title: string; draft: boolean }>()
  for (const d of docs) {
    const id = d._id.replace(/^drafts\./, '')
    const draft = d._id.startsWith('drafts.')
    if (!byId.has(id) || draft) byId.set(id, { id, title: d.title || 'Untitled', draft })
  }
  return Response.json({ docs: [...byId.values()] })
}

/**
 * POST /api/upload (multipart form)
 *   file         the image
 *   type         one of UPLOAD_TYPES
 *   title        optional; defaults to the file name
 *   caption      optional; Dispatch "thought", or the image caption in an essay/project
 *   orientation  landscape | portrait (worked out in the browser)
 *   date         Dispatch only: YYYY-MM-DD, the date the photo was taken
 *   schedule     Dispatch only: "1" publishes it now with its date, so it appears on that day
 *   targetId     essay/project only: add to this document instead of making a new one
 */
export async function POST(request: Request) {
  const denied = authorize(request)
  if (denied) return denied

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ error: 'Could not read the upload (it may be too large).' }, { status: 400 })
  }

  const file = form.get('file')
  const type = str(form, 'type')
  if (!(file instanceof File) || !file.type.startsWith('image/')) {
    return Response.json({ error: 'Please send an image file.' }, { status: 400 })
  }
  if (!isUploadType(type)) {
    return Response.json({ error: 'Pick what sort of image this is.' }, { status: 400 })
  }

  const title = str(form, 'title') || titleFromFilename(file.name)
  const caption = str(form, 'caption')
  const orientation = str(form, 'orientation') === 'portrait' ? 'portrait' : 'landscape'
  const targetId = str(form, 'targetId')
  const schedule = str(form, 'schedule') === '1' && type === 'dispatch'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(form, 'date')) ? str(form, 'date') : ''

  try {
    const asset = await writeClient.assets.upload('image', Buffer.from(await file.arrayBuffer()), {
      filename: file.name,
      contentType: file.type,
    })
    const image: Image = { _type: 'image', asset: { _type: 'reference', _ref: asset._id } }

    if (targetId && UPLOAD_TYPES[type].collection) {
      const id = await addToCollection(type, targetId, { ...image, _key: key(), ...(caption ? { caption } : {}) })
      return Response.json({ ok: true, id, studioUrl: studioUrl(type, id), appended: true })
    }

    const doc = buildDocument(type, { title, caption, orientation, date, image })
    if (schedule && !date) throw new Error('A scheduled dispatch needs a date.')
    // Scheduled dispatches are published with their (future) date; the site hides them until that day.
    const _id = schedule ? crypto.randomUUID() : `drafts.${crypto.randomUUID()}`
    const created = await writeClient.create({ _id, ...doc })
    const id = created._id.replace(/^drafts\./, '')
    return Response.json({ ok: true, id, studioUrl: studioUrl(type, id), appended: false })
  } catch (err) {
    console.error('Upload failed', err)
    const message = err instanceof Error ? err.message : 'Upload failed.'
    return Response.json({ error: message }, { status: 500 })
  }
}

type QueueItem = { _id: string; date: string; thought?: string; imageOrientation?: string; image?: unknown }

/** Today's dispatch and every scheduled one after it, in order. Published documents only. */
async function queueItems() {
  const today = siteToday()
  const docs = await writeClient.fetch<(QueueItem & { hasDraft: boolean })[]>(
    `*[_type == "dispatch" && !(_id in path("drafts.**")) && date >= $today] | order(date asc, _createdAt asc) {
      _id, date, thought, imageOrientation, image,
      "hasDraft": defined(*[_id == "drafts." + ^._id][0]._id)
    }`,
    { today },
  )
  return docs.map((d) => ({
    id: d._id,
    date: d.date,
    thought: d.thought ?? '',
    orientation: d.imageOrientation === 'portrait' ? 'portrait' : 'landscape',
    image: d.image ? urlFor(d.image as never).width(480).auto('format').url() : null,
    live: d.date <= today,
    hasDraft: d.hasDraft,
  }))
}

/**
 * PATCH /api/upload (JSON) — change the dispatch queue
 *   { action: "thought", id, thought }   edit the words under a photo
 *   { action: "swap", a, b }             trade the days of two dispatches
 *   { action: "remove", id }             delete one; everything after it moves up a day
 * Edits also apply to an unpublished Studio draft of the same dispatch, so the two don't drift apart.
 */
export async function PATCH(request: Request) {
  const denied = authorize(request)
  if (denied) return denied

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Could not read the request.' }, { status: 400 })
  }
  const id = (v: unknown) => (typeof v === 'string' && /^[\w-]+$/.test(v) ? v : null)

  try {
    const items = await queueItems()
    const find = (x: string | null) => items.find((i) => i.id === x)
    const tx = writeClient.transaction()
    const patchBoth = (item: { id: string; hasDraft: boolean }, set: Record<string, unknown>) => {
      tx.patch(item.id, (p) => p.set(set))
      if (item.hasDraft) tx.patch(`drafts.${item.id}`, (p) => p.set(set))
    }

    if (body.action === 'thought') {
      const item = find(id(body.id))
      if (!item) return Response.json({ error: 'That dispatch is no longer in the queue.' }, { status: 404 })
      patchBoth(item, { thought: String(body.thought ?? '').slice(0, 2000) })
    } else if (body.action === 'swap') {
      const a = find(id(body.a))
      const b = find(id(body.b))
      if (!a || !b) return Response.json({ error: 'The queue changed; refresh and try again.' }, { status: 409 })
      patchBoth(a, { date: b.date })
      patchBoth(b, { date: a.date })
    } else if (body.action === 'remove') {
      const at = items.findIndex((i) => i.id === id(body.id))
      if (at < 0) return Response.json({ error: 'That dispatch is no longer in the queue.' }, { status: 404 })
      tx.delete(items[at].id)
      if (items[at].hasDraft) tx.delete(`drafts.${items[at].id}`)
      // Close the gap: each later dispatch takes the day of the one before it.
      for (let i = items.length - 1; i > at; i--) patchBoth(items[i], { date: items[i - 1].date })
    } else {
      return Response.json({ error: 'Unknown change.' }, { status: 400 })
    }

    await tx.commit({ visibility: 'sync' })
    return Response.json({ items: await queueItems() })
  } catch (err) {
    console.error('Queue change failed', err)
    return Response.json({ error: err instanceof Error ? err.message : 'Could not change the queue.' }, { status: 500 })
  }
}

async function dispatchQueue() {
  const today = siteToday()
  const { last, scheduled } = await writeClient.fetch<{ last: string | null; scheduled: number }>(
    `{
      "last": *[_type == "dispatch" && !(_id in path("drafts.**")) && defined(date)] | order(date desc)[0].date,
      "scheduled": count(*[_type == "dispatch" && !(_id in path("drafts.**")) && date > $today])
    }`,
    { today },
  )
  // One a day: the day after the latest dispatch, or today if nothing is out today yet.
  let next = today
  if (last && last >= today) {
    const d = new Date(`${last}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + 1)
    next = d.toISOString().slice(0, 10)
  }
  return { today, last: last && last > today ? last : null, scheduled, next }
}

type Image = { _type: 'image'; asset: { _type: 'reference'; _ref: string } }
type NewDocument = { _type: UploadType } & Record<string, unknown>

function buildDocument(
  type: UploadType,
  {
    title,
    caption,
    orientation,
    date,
    image,
  }: { title: string; caption: string; orientation: string; date: string; image: Image },
): NewDocument {
  const slug = { _type: 'slug', current: slugify(title) }
  // Field defaults mirror the initialValue settings in sanity/schemaTypes, which the API does not apply.
  switch (type) {
    case 'dispatch':
      return {
        _type: 'dispatch',
        thought: caption,
        date: date || new Date().toISOString().slice(0, 10),
        image,
        imageOrientation: orientation,
        printAvailable: false,
      }
    case 'print':
      return { _type: 'print', title, slug, image, editionType: 'open', paper: 'Baryta 315gsm', featured: true }
    case 'keeEdition':
      return {
        _type: 'keeEdition',
        title,
        month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        image,
        paper: 'Baryta 315gsm · Signed',
        price: 380,
        editionSize: 10,
        secondEditionSize: 25,
        active: true,
      }
    case 'drop':
      return {
        _type: 'drop',
        title,
        image,
        format: '8×10',
        paper: 'Baryta 315gsm',
        signed: true,
        shipsWithin: '2 weeks',
        sold: false,
      }
    case 'essay':
    case 'project':
      return {
        _type: type,
        title,
        slug,
        coverImage: image,
        // Essays read like a story: photos go into the body, in order, so words can sit between them.
        ...(type === 'essay'
          ? { body: [{ ...image, _key: key(), layout: 'wide', ...(caption ? { caption } : {}) }] }
          : { images: [{ ...image, _key: key(), ...(caption ? { caption } : {}) }] }),
        featured: type === 'project',
        ...(type === 'project' ? { status: 'active', openForSubmissions: false } : {}),
      }
  }
}

/** Append an image to an essay/project's draft, making the draft from the published version if needed. */
async function addToCollection(type: UploadType, targetId: string, item: Record<string, unknown>) {
  const id = targetId.replace(/^drafts\./, '')
  const draftId = `drafts.${id}`
  const [draft, published] = await writeClient.getDocuments([draftId, id])
  const existing = draft ?? published
  if (!existing || existing._type !== type) throw new Error('That essay or project no longer exists.')

  if (!draft) {
    await writeClient.createIfNotExists({ ...published!, _id: draftId, _type: type })
  }
  const field = type === 'essay' ? 'body' : 'images'
  const entry = type === 'essay' ? { ...item, layout: 'wide' } : item
  await writeClient
    .patch(draftId)
    .setIfMissing({ [field]: [], coverImage: { _type: 'image', asset: (item as { asset: unknown }).asset } })
    .append(field, [entry])
    .commit({ autoGenerateArrayKeys: true })
  return id
}

function studioUrl(type: UploadType, id: string) {
  return `/studio/structure/${type};${id}`
}
