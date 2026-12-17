'use client'

import { useCallback, useEffect, useState } from 'react'

type QueueItem = {
  id: string
  date: string
  thought: string
  orientation: 'landscape' | 'portrait'
  image: string | null
  live: boolean
  hasDraft: boolean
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

function whenLabel(item: QueueItem, todayIso: string) {
  if (item.live) return 'On the site today'
  const days = Math.round(
    (Date.parse(`${item.date}T12:00:00Z`) - Date.parse(`${todayIso}T12:00:00Z`)) / 86_400_000,
  )
  return days === 1 ? 'Tomorrow' : `In ${days} days`
}

export default function QueueView({ passcode, onLocked }: { passcode: string; onLocked: (message?: string) => void }) {
  const [items, setItems] = useState<QueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<string | null>(null)

  const todayIso = items?.find((i) => i.live)?.date ?? items?.[0]?.date ?? ''

  const handle = useCallback(
    async (res: Response) => {
      const body = await res.json().catch(() => ({ error: `Something went wrong (${res.status}).` }))
      if (res.status === 401) {
        onLocked(body.error)
        return null
      }
      if (!res.ok) throw new Error(body.error)
      return body.items as QueueItem[]
    },
    [onLocked],
  )

  useEffect(() => {
    let cancelled = false
    fetch('/api/upload?queue=list', { headers: { 'x-upload-passcode': passcode } })
      .then(handle)
      .then((list) => !cancelled && list && setItems(list))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [passcode, handle])

  async function change(body: Record<string, unknown>, busyKey: string) {
    setBusyId(busyKey)
    setError(null)
    try {
      const list = await fetch('/api/upload', {
        method: 'PATCH',
        headers: { 'x-upload-passcode': passcode, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).then(handle)
      if (list) setItems(list)
      return !!list
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the queue.')
      return false
    } finally {
      setBusyId(null)
    }
  }

  async function saveThought(item: QueueItem) {
    const next = drafts[item.id]
    if (next === undefined || next === item.thought) return
    if (await change({ action: 'thought', id: item.id, thought: next }, item.id)) {
      setDrafts((d) => {
        const rest = { ...d }
        delete rest[item.id]
        return rest
      })
      setSaved(item.id)
      setTimeout(() => setSaved((s) => (s === item.id ? null : s)), 1800)
    }
  }

  if (!items) {
    return (
      <section className="up-section">
        <p className="label">{error ? <span className="up-error">{error}</span> : 'Loading the queue…'}</p>
      </section>
    )
  }

  const upcoming = items.filter((i) => !i.live)
  const last = items[items.length - 1]

  return (
    <section className="up-section">
      <div className="up-list-head">
        <h2 className="label">
          Dispatch queue · {upcoming.length} waiting
          {last && !last.live ? ` · runs to ${prettyDate(last.date)}` : ''}
        </h2>
      </div>
      {error && <p className="up-error">{error}</p>}
      {items.length === 0 && (
        <p className="up-empty">
          Nothing is scheduled. Choose Dispatch on the Upload tab and drop in photos to start a one-a-day queue.
        </p>
      )}
      <ul className="up-list">
        {items.map((it, i) => {
          const busy = busyId !== null
          const text = drafts[it.id] ?? it.thought
          return (
            <li key={it.id} className={`up-item q-item${it.live ? ' live' : ''}`}>
              {it.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image} alt="" />
              ) : (
                <span className="q-noimg" />
              )}
              <div className="up-fields">
                <p className="up-date label">
                  <strong>{prettyDate(it.date)}</strong> · {whenLabel(it, todayIso)}
                </p>
                <textarea
                  aria-label={`Thought for ${prettyDate(it.date)}`}
                  placeholder="Thought (optional)"
                  rows={2}
                  value={text}
                  onChange={(e) => setDrafts((d) => ({ ...d, [it.id]: e.target.value }))}
                  onBlur={() => saveThought(it)}
                  disabled={busyId === it.id}
                />
                <p className="up-status label">
                  {busyId === it.id
                    ? 'Saving…'
                    : saved === it.id
                      ? 'Saved'
                      : drafts[it.id] !== undefined && drafts[it.id] !== it.thought
                        ? 'Unsaved: click outside the box to save'
                        : ''}
                  {it.hasDraft && ' · has unpublished Studio edits'}
                </p>
                {confirming === it.id && (
                  <div className="q-confirm">
                    <span>
                      Delete this dispatch?{' '}
                      {it.live
                        ? 'It comes off the site now, and tomorrow’s moves to today.'
                        : 'Everything after it moves up a day.'}
                    </span>
                    <button
                      className="up-primary"
                      onClick={async () => {
                        await change({ action: 'remove', id: it.id }, it.id)
                        setConfirming(null)
                      }}
                      disabled={busy}
                    >
                      Delete
                    </button>
                    <button className="up-secondary" onClick={() => setConfirming(null)} disabled={busy}>
                      Keep
                    </button>
                  </div>
                )}
              </div>
              <div className="up-item-tools">
                <button
                  aria-label="Move a day earlier"
                  title="Move a day earlier"
                  onClick={() => change({ action: 'swap', a: it.id, b: items[i - 1].id }, it.id)}
                  disabled={busy || i === 0}
                >
                  ↑
                </button>
                <button
                  aria-label="Move a day later"
                  title="Move a day later"
                  onClick={() => change({ action: 'swap', a: it.id, b: items[i + 1].id }, it.id)}
                  disabled={busy || i === items.length - 1}
                >
                  ↓
                </button>
                <button aria-label="Delete" title="Delete" onClick={() => setConfirming(it.id)} disabled={busy}>
                  ×
                </button>
                <a
                  className="q-studio"
                  href={`/studio/structure/dispatch;${it.id}`}
                  target="_blank"
                  rel="noreferrer"
                  title="Open in Studio"
                >
                  Studio
                </a>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
