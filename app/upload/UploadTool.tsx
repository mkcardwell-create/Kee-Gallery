'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { photoDate } from './exif'
import QueueView from './QueueView'
import { MAX_UPLOAD_BYTES, UPLOAD_TYPES, type UploadType } from './types'

type Status = 'ready' | 'uploading' | 'done' | 'error'

type Item = {
  id: string
  file: File
  preview: string
  orientation: 'landscape' | 'portrait'
  title: string
  caption: string
  /** Date the photo was taken (from EXIF), if known */
  taken: string | null
  /** Dispatch date: the scheduled day, or (drafts mode) editable */
  date: string
  status: Status
  message?: string
  studioUrl?: string
}

type Collection = { id: string; title: string; draft: boolean }

const PASSCODE_KEY = 'kee-upload-passcode'
const TYPE_KEY = 'kee-upload-type'
const MODE_KEY = 'kee-upload-dispatch-mode'

type DispatchMode = 'daily' | 'drafts'

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function prettyDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function titleFromFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : ''
}

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not read this image.'))
    img.src = url
  })
}

/** Re-encode as JPEG, stepping down size until it fits under the server's body limit. */
async function shrinkToFit(file: File, img: HTMLImageElement): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES) return file
  let longEdge = Math.min(6000, Math.max(img.naturalWidth, img.naturalHeight))
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = longEdge / Math.max(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
    if (blob && blob.size <= MAX_UPLOAD_BYTES) {
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
    }
    longEdge = Math.round(longEdge * 0.8)
  }
  throw new Error('Image is too large to upload.')
}

export default function UploadTool() {
  // This component only renders in the browser (see ClientOnly), so localStorage is safe here.
  const [passcode, setPasscode] = useState(() => localStorage.getItem(PASSCODE_KEY) ?? '')
  const [unlocked, setUnlocked] = useState(() => !!localStorage.getItem(PASSCODE_KEY))
  const [type, setType] = useState<UploadType | null>(() => {
    const saved = localStorage.getItem(TYPE_KEY)
    return saved && saved in UPLOAD_TYPES ? (saved as UploadType) : null
  })
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'upload' | 'queue'>('upload')
  const [banner, setBanner] = useState<string | null>(null)

  // Essay / project target
  const [collections, setCollections] = useState<Collection[]>([])
  const [target, setTarget] = useState<string>('new')
  const [collectionTitle, setCollectionTitle] = useState('')

  // Dispatch: one a day (published with future dates) or plain drafts
  const [dispatchMode, setDispatchMode] = useState<DispatchMode>(() =>
    localStorage.getItem(MODE_KEY) === 'drafts' ? 'drafts' : 'daily',
  )
  const [queueStart, setQueueStart] = useState<string | null>(null)
  const [queueInfo, setQueueInfo] = useState<{ last: string | null; scheduled: number } | null>(null)
  const daily = type === 'dispatch' && dispatchMode === 'daily'

  const fileInput = useRef<HTMLInputElement>(null)
  const isCollection = type ? UPLOAD_TYPES[type].collection : false

  useEffect(() => {
    if (!unlocked || !type || !UPLOAD_TYPES[type].collection) return
    let cancelled = false
    fetch(`/api/upload?type=${type}`, { headers: { 'x-upload-passcode': passcode } })
      .then(async (res) => {
        const body = await res.json()
        if (res.status === 401) lock(body.error)
        else if (!res.ok) throw new Error(body.error)
        else if (!cancelled) setCollections(body.docs)
      })
      .catch((e) => !cancelled && setBanner(e.message))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, type])

  const refreshQueue = useCallback(
    () =>
      fetch('/api/upload?queue=dispatch', { headers: { 'x-upload-passcode': passcode } }).then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setQueueStart(body.next)
        setQueueInfo({ last: body.last, scheduled: body.scheduled })
      }),
    [passcode],
  )

  useEffect(() => {
    if (!unlocked || type !== 'dispatch') return
    let cancelled = false
    fetch('/api/upload?queue=dispatch', { headers: { 'x-upload-passcode': passcode } })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        if (cancelled) return
        setQueueStart(body.next)
        setQueueInfo({ last: body.last, scheduled: body.scheduled })
      })
      .catch((e) => !cancelled && setBanner(e.message))
    return () => {
      cancelled = true
    }
  }, [unlocked, type, passcode])

  /** The day each waiting item will go out, in list order. */
  function scheduleFor(list: Item[]) {
    const dates = new Map<string, string>()
    if (!queueStart) return dates
    let n = 0
    for (const it of list) if (it.status !== 'done') dates.set(it.id, addDays(queueStart, n++))
    return dates
  }

  function sortByTaken() {
    setItems((prev) => {
      const done = prev.filter((i) => i.status === 'done')
      const rest = prev
        .filter((i) => i.status !== 'done')
        .sort((a, b) => (a.taken ?? '9999').localeCompare(b.taken ?? '9999'))
      return [...done, ...rest]
    })
  }

  function move(id: string, by: number) {
    setItems((prev) => {
      const i = prev.findIndex((x) => x.id === id)
      const j = i + by
      if (i < 0 || j < 0 || j >= prev.length || prev[j].status === 'done') return prev
      const next = [...prev]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  function lock(message?: string) {
    localStorage.removeItem(PASSCODE_KEY)
    setUnlocked(false)
    setBanner(message ?? null)
  }

  function chooseType(t: UploadType) {
    setType(t)
    setTarget('new')
    setCollections([])
    localStorage.setItem(TYPE_KEY, t)
  }

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const images = [...files].filter((f) => f.type.startsWith('image/'))
    if (!images.length) {
      setBanner('Those weren’t images.')
      return
    }
    setBanner(null)
    const added = await Promise.all(
      images.map(async (file): Promise<Item> => {
        const preview = URL.createObjectURL(file)
        let orientation: Item['orientation'] = 'landscape'
        try {
          const img = await loadImage(preview)
          orientation = img.naturalHeight > img.naturalWidth ? 'portrait' : 'landscape'
        } catch {}
        const taken = await photoDate(file)
        return {
          id: crypto.randomUUID(),
          file,
          preview,
          orientation,
          title: titleFromFilename(file.name),
          caption: '',
          taken,
          date: taken ?? today(),
          status: 'ready',
        }
      }),
    )
    setItems((prev) => [...prev, ...added])
  }, [])

  // Paste from clipboard (e.g. copy in Photos, paste here)
  useEffect(() => {
    if (!unlocked) return
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files
      if (files?.length) addFiles(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [unlocked, addFiles])

  function update(id: string, patch: Partial<Item>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  function remove(id: string) {
    setItems((prev) => {
      const it = prev.find((i) => i.id === id)
      if (it) URL.revokeObjectURL(it.preview)
      return prev.filter((i) => i.id !== id)
    })
  }

  async function uploadOne(item: Item, collectionId: string): Promise<string | 'locked' | null> {
    update(item.id, { status: 'uploading', message: undefined })
    try {
      const img = await loadImage(item.preview)
      const file = await shrinkToFit(item.file, img)
      const form = new FormData()
      form.append('file', file)
      form.append('type', type!)
      form.append('orientation', item.orientation)
      form.append('caption', item.caption)
      form.append('date', item.date)
      if (daily) form.append('schedule', '1')
      form.append('title', isCollection ? collectionTitle : item.title)
      if (collectionId) form.append('targetId', collectionId)

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'x-upload-passcode': passcode },
        body: form,
      })
      const body = await res.json().catch(() => ({ error: `Upload failed (${res.status}).` }))
      if (res.status === 401) {
        update(item.id, { status: 'ready' })
        lock(body.error)
        return 'locked'
      }
      if (!res.ok) throw new Error(body.error)
      update(item.id, { status: 'done', studioUrl: body.studioUrl })
      return body.id as string
    } catch (e) {
      update(item.id, { status: 'error', message: e instanceof Error ? e.message : 'Upload failed.' })
      return null
    }
  }

  async function uploadAll() {
    if (!type) return
    setBusy(true)
    setBanner(null)
    let queue = items.filter((i) => i.status !== 'done')
    if (daily) {
      if (!queueStart) {
        setBanner('Still working out the next free day; try again in a moment.')
        setBusy(false)
        return
      }
      // Fix each photo's day before sending, so parallel uploads can't collide.
      const dates = scheduleFor(items)
      queue = queue.map((i) => ({ ...i, date: dates.get(i.id)! }))
      for (const i of queue) update(i.id, { date: i.date })
    }

    if (isCollection) {
      // One at a time: the first image creates the essay/project draft and the rest join it.
      let collectionId = target !== 'new' ? target : ''
      for (const item of queue) {
        const result = await uploadOne(item, collectionId)
        if (result === 'locked') break
        if (result) collectionId = result
      }
      if (collectionId) {
        const id = collectionId
        setCollections((prev) =>
          prev.some((c) => c.id === id) ? prev : [{ id, title: collectionTitle || 'Untitled', draft: true }, ...prev],
        )
        setTarget(id)
      }
    } else {
      // Separate drafts: send three at a time so a big batch goes quickly.
      let stop = false
      const worker = async () => {
        while (!stop && queue.length) {
          if ((await uploadOne(queue.shift()!, '')) === 'locked') stop = true
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (type === 'dispatch') await refreshQueue().catch(() => {})
    }
    setBusy(false)
  }

  if (!unlocked) {
    return (
      <div className="up">
        <Header />
        <form
          className="up-lock"
          onSubmit={(e) => {
            e.preventDefault()
            if (!passcode) return
            localStorage.setItem(PASSCODE_KEY, passcode)
            setUnlocked(true)
            setBanner(null)
          }}
        >
          <label className="label" htmlFor="passcode">
            Passcode
          </label>
          <input
            id="passcode"
            type="password"
            autoComplete="current-password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            autoFocus
          />
          <button type="submit">Unlock</button>
          {banner && <p className="up-error">{banner}</p>}
        </form>
      </div>
    )
  }

  const schedule = daily ? scheduleFor(items) : new Map<string, string>()
  const pending = items.filter((i) => i.status !== 'done').length
  const done = items.filter((i) => i.status === 'done')

  if (view === 'queue') {
    return (
      <div className="up">
        <Header onLock={() => lock()} view={view} onView={setView} />
        <QueueView passcode={passcode} onLocked={lock} />
      </div>
    )
  }

  return (
    <div
      className="up"
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        addFiles(e.dataTransfer.files)
      }}
    >
      <Header onLock={() => lock()} view={view} onView={setView} />

      <section className="up-section">
        <h2 className="label">1 · What sort of image?</h2>
        <div className="up-types" role="radiogroup">
          {(Object.keys(UPLOAD_TYPES) as UploadType[]).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={type === t}
              className={type === t ? 'on' : ''}
              onClick={() => chooseType(t)}
              disabled={busy}
            >
              <span>{UPLOAD_TYPES[t].label}</span>
              <small>{UPLOAD_TYPES[t].hint}</small>
            </button>
          ))}
        </div>

        {type && isCollection && (
          <div className="up-target">
            <label className="label" htmlFor="target">
              Add to
            </label>
            <select id="target" value={target} onChange={(e) => setTarget(e.target.value)} disabled={busy}>
              <option value="new">A new {UPLOAD_TYPES[type].label.toLowerCase()}</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                  {c.draft ? ' (draft)' : ''}
                </option>
              ))}
            </select>
            {target === 'new' && (
              <input
                placeholder={`${UPLOAD_TYPES[type].label} title`}
                value={collectionTitle}
                onChange={(e) => setCollectionTitle(e.target.value)}
                disabled={busy}
              />
            )}
          </div>
        )}

        {type === 'dispatch' && (
          <div className="up-mode">
            <div className="up-types up-types-2" role="radiogroup">
              {(
                [
                  ['daily', 'One a day', 'Each photo gets the next free day and appears on the site that day'],
                  ['drafts', 'Save as drafts', 'Nothing appears until you publish it in Studio'],
                ] as const
              ).map(([m, label, hint]) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={dispatchMode === m}
                  className={dispatchMode === m ? 'on' : ''}
                  onClick={() => {
                    setDispatchMode(m)
                    localStorage.setItem(MODE_KEY, m)
                  }}
                  disabled={busy}
                >
                  <span>{label}</span>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
            {daily && queueInfo && (
              <p className="label up-queue">
                {queueInfo.scheduled > 0
                  ? `${queueInfo.scheduled} already waiting · queue runs to ${prettyDate(queueInfo.last!)} · `
                  : 'Queue is empty · '}
                next free day {queueStart ? prettyDate(queueStart) : '…'}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="up-section">
        <h2 className="label">2 · Drop images</h2>
        <button
          className={`up-drop${dragging ? ' over' : ''}`}
          onClick={() => fileInput.current?.click()}
          type="button"
        >
          <span className="up-drop-big">Drop images here</span>
          <span className="label">or tap to choose · or paste</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files)
            e.target.value = ''
          }}
        />
        {banner && <p className="up-error">{banner}</p>}
      </section>

      {items.length > 0 && (
        <section className="up-section">
          <div className="up-list-head">
            <h2 className="label">
              3 · Check and send · {items.length} photo{items.length === 1 ? '' : 's'}
            </h2>
            {daily && pending > 1 && (
              <button className="label" onClick={sortByTaken} disabled={busy}>
                Order by date taken
              </button>
            )}
          </div>
          <ul className="up-list">
            {items.map((it) => (
              <li key={it.id} className={`up-item ${it.status}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.preview} alt="" />
                <div className="up-fields">
                  {!isCollection && type !== 'dispatch' && (
                    <input
                      aria-label="Title"
                      placeholder="Title"
                      value={it.title}
                      onChange={(e) => update(it.id, { title: e.target.value })}
                      disabled={it.status === 'done' || busy}
                    />
                  )}
                  {(type === 'dispatch' || isCollection) && (
                    <textarea
                      aria-label={type === 'dispatch' ? 'Thought' : 'Caption'}
                      placeholder={type === 'dispatch' ? 'Thought (optional)' : 'Caption (optional)'}
                      rows={2}
                      value={it.caption}
                      onChange={(e) => update(it.id, { caption: e.target.value })}
                      disabled={it.status === 'done' || busy}
                    />
                  )}
                  {type === 'dispatch' &&
                    (daily ? (
                      <p className="up-date label">
                        {it.status === 'done' ? 'Goes out ' : 'Will go out '}
                        <strong>{prettyDate(it.status === 'done' ? it.date : (schedule.get(it.id) ?? it.date))}</strong>
                        {it.taken && <span> · taken {prettyDate(it.taken)}</span>}
                      </p>
                    ) : (
                      <label className="up-date label">
                        Date
                        <input
                          type="date"
                          value={it.date}
                          onChange={(e) => update(it.id, { date: e.target.value })}
                          disabled={it.status === 'done' || busy}
                        />
                        {!it.taken && <span>No date in photo · using today</span>}
                      </label>
                    ))}
                  <p className="up-status label">
                    {it.status === 'ready' && `${it.orientation} · ${(it.file.size / 1e6).toFixed(1)} MB`}
                    {it.status === 'uploading' && 'Uploading…'}
                    {it.status === 'done' && (
                      <>
                        Draft saved ·{' '}
                        <a href={it.studioUrl} target="_blank" rel="noreferrer">
                          Open in Studio
                        </a>
                      </>
                    )}
                    {it.status === 'error' && <span className="up-error">{it.message}</span>}
                  </p>
                </div>
                <div className="up-item-tools">
                  {it.status !== 'uploading' && (
                    <button className="up-remove" aria-label="Remove" onClick={() => remove(it.id)} disabled={busy}>
                      ×
                    </button>
                  )}
                  {daily && it.status !== 'done' && (
                    <>
                      <button aria-label="Move earlier" onClick={() => move(it.id, -1)} disabled={busy}>
                        ↑
                      </button>
                      <button aria-label="Move later" onClick={() => move(it.id, 1)} disabled={busy}>
                        ↓
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="up-actions">
            {done.length > 0 && (
              <button
                className="up-secondary"
                onClick={() => setItems((prev) => prev.filter((i) => i.status !== 'done'))}
                disabled={busy}
              >
                Clear finished
              </button>
            )}
            <button className="up-primary" onClick={uploadAll} disabled={!type || !pending || busy}>
              {busy
                ? 'Uploading…'
                : !type
                  ? 'Pick a type first'
                  : !pending
                    ? 'All sent'
                    : daily
                      ? `Queue ${pending} dispatch${pending === 1 ? '' : 'es'}, one a day`
                      : `Add ${pending} to ${UPLOAD_TYPES[type].label} as draft${pending === 1 ? '' : 's'}`}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

function Header({
  onLock,
  view,
  onView,
}: {
  onLock?: () => void
  view?: 'upload' | 'queue'
  onView?: (v: 'upload' | 'queue') => void
}) {
  return (
    <header className="up-header">
      <div className="brand">
        Kee Gallery
        <span className="brand-dot" aria-hidden="true" />
        <span className="label">Upload</span>
      </div>
      <nav>
        {onView && (
          <div className="up-viewtabs" role="tablist">
            {(['upload', 'queue'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => onView(v)}>
                {v === 'upload' ? 'Upload' : 'Queue'}
              </button>
            ))}
          </div>
        )}
        <a className="label" href="/studio" target="_blank" rel="noreferrer">
          Studio
        </a>
        {onLock && (
          <button className="label" onClick={onLock}>
            Lock
          </button>
        )}
      </nav>
    </header>
  )
}
