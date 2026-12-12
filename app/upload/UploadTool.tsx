'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { MAX_UPLOAD_BYTES, UPLOAD_TYPES, type UploadType } from './types'

type Status = 'ready' | 'uploading' | 'done' | 'error'

type Item = {
  id: string
  file: File
  preview: string
  orientation: 'landscape' | 'portrait'
  title: string
  caption: string
  status: Status
  message?: string
  studioUrl?: string
}

type Collection = { id: string; title: string; draft: boolean }

const PASSCODE_KEY = 'kee-upload-passcode'
const TYPE_KEY = 'kee-upload-type'

function titleFromFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : ''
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
  const [banner, setBanner] = useState<string | null>(null)

  // Essay / project target
  const [collections, setCollections] = useState<Collection[]>([])
  const [target, setTarget] = useState<string>('new')
  const [collectionTitle, setCollectionTitle] = useState('')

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
        return {
          id: crypto.randomUUID(),
          file,
          preview,
          orientation,
          title: titleFromFilename(file.name),
          caption: '',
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

  async function uploadAll() {
    if (!type) return
    setBusy(true)
    setBanner(null)
    // For a new essay/project, the first image creates the draft and the rest join it.
    let collectionId = isCollection && target !== 'new' ? target : ''

    for (const item of items) {
      if (item.status === 'done') continue
      update(item.id, { status: 'uploading', message: undefined })
      try {
        const img = await loadImage(item.preview)
        const file = await shrinkToFit(item.file, img)
        const form = new FormData()
        form.append('file', file)
        form.append('type', type)
        form.append('orientation', item.orientation)
        form.append('caption', item.caption)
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
          break
        }
        if (!res.ok) throw new Error(body.error)
        if (isCollection) collectionId = body.id
        update(item.id, { status: 'done', studioUrl: body.studioUrl })
      } catch (e) {
        update(item.id, { status: 'error', message: e instanceof Error ? e.message : 'Upload failed.' })
      }
    }
    if (isCollection && collectionId) {
      const id = collectionId
      setCollections((prev) =>
        prev.some((c) => c.id === id) ? prev : [{ id, title: collectionTitle || 'Untitled', draft: true }, ...prev],
      )
      setTarget(id)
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

  const pending = items.filter((i) => i.status !== 'done').length
  const done = items.filter((i) => i.status === 'done')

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
      <Header onLock={() => lock()} />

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
          <h2 className="label">3 · Check and send</h2>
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
                {it.status !== 'uploading' && (
                  <button className="up-remove" aria-label="Remove" onClick={() => remove(it.id)} disabled={busy}>
                    ×
                  </button>
                )}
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
                  : `Add ${pending} to ${UPLOAD_TYPES[type].label} as draft${pending === 1 ? '' : 's'}`}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

function Header({ onLock }: { onLock?: () => void }) {
  return (
    <header className="up-header">
      <div className="brand">
        Kee Gallery
        <span className="brand-dot" aria-hidden="true" />
        <span className="label">Upload to drafts</span>
      </div>
      <nav>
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
