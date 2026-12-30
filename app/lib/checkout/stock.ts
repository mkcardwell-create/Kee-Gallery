// Edition counts for checkout. Plain functions with no imports, so pages,
// routes and tests all work the count out the same way.
//
// Copies left = edition size − sold − holds that haven't expired.

export type CheckoutMode = 'test' | 'live'

export type Hold = {
  _key: string
  holdId: string
  /** ISO time the hold ends */
  expiresAt: string
}

export type StockDoc = {
  _id: string
  _rev?: string
  sold?: number
  holds?: Hold[]
}

export type EditionCounts = {
  _id: string
  editionSize?: number
  /** Hand-typed count from before checkout. Only used to seed the live sold count once. */
  editionRemaining?: number
}

/** How long Stripe's checkout page stays open (Stripe's shortest allowed). */
export const CHECKOUT_PAGE_MINUTES = 30
/** How long a copy is set aside: 5 minutes longer than Stripe's page, so a held copy can't be sold twice. */
export const HOLD_MINUTES = 35

export type AvailabilityState = 'available' | 'held' | 'soldout' | 'not-for-sale'

export type Availability = {
  state: AvailabilityState
  size: number
  sold: number
  held: number
  left: number
}

/** Stock document id for an edition. Ids with no dot are public, so pages can read the count. */
export function stockIdFor(editionId: string, mode: CheckoutMode) {
  return mode === 'live' ? `stock-${editionId}` : `stock-test-${editionId}`
}

/** Prefix passed to GROQ queries as $stockPrefix. */
export function stockPrefixFor(mode: CheckoutMode) {
  return mode === 'live' ? 'stock-' : 'stock-test-'
}

/**
 * Order document id. Ids with a dot are private in Sanity (only readable with a token
 * or in Studio), which keeps buyers' names and addresses off the public API.
 */
export function orderIdFor(sessionId: string, mode: CheckoutMode) {
  return mode === 'live' ? `orders.${sessionId}` : `orders.test.${sessionId}`
}

/** Sanity ids can only hold these characters; edition ids from the page are checked against it. */
export function isSafeDocId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_-]{0,99}$/.test(id)
}

export function activeHolds(holds: Hold[] | undefined, now: number): Hold[] {
  return (holds ?? []).filter((h) => {
    const t = Date.parse(h.expiresAt)
    return Number.isFinite(t) && t > now
  })
}

/**
 * Sold count to start from when an edition's stock document is first made.
 * Live: copies already sold by inquiry, read from the old hand-typed "Remaining" field.
 * Test: always 0, so test sales never touch the real count.
 */
export function startingSold(edition: EditionCounts, mode: CheckoutMode): number {
  if (mode !== 'live') return 0
  const size = edition.editionSize
  const remaining = edition.editionRemaining
  if (!size || size < 1 || typeof remaining !== 'number') return 0
  return Math.min(size, Math.max(0, Math.round(size - remaining)))
}

export function availability(
  edition: EditionCounts,
  stock: StockDoc | null | undefined,
  mode: CheckoutMode,
  now: number,
): Availability {
  const size = edition.editionSize && edition.editionSize > 0 ? Math.floor(edition.editionSize) : 0
  const sold = Math.max(0, Math.floor(stock?.sold ?? startingSold(edition, mode)))
  const held = activeHolds(stock?.holds, now).length
  const left = Math.max(0, size - sold - held)
  let state: AvailabilityState
  if (!size) state = 'not-for-sale'
  else if (left > 0) state = 'available'
  else if (held > 0 && sold < size) state = 'held'
  else state = 'soldout'
  return { state, size, sold, held, left }
}

/** The count line shown on the Print Shop, e.g. "3 of 10 remaining". */
export function availabilityText(a: Availability): string {
  if (!a.size) return ''
  if (a.state === 'available') return `${a.left} of ${a.size} remaining`
  if (a.state === 'held') {
    const onHold = Math.min(a.held, a.size - a.sold)
    return `Edition of ${a.size} · ${onHold === 1 ? 'last copy' : `last ${onHold} copies`} on hold`
  }
  return `Edition of ${a.size} · sold out`
}

/** Short form for the homepage, e.g. "3 remaining". */
export function availabilityShort(a: Availability): string {
  if (!a.size) return ''
  if (a.state === 'available') return `${a.left} remaining`
  if (a.state === 'held') return 'last copy on hold'
  return 'sold out'
}

export function newHold(now: number, id: string): Hold {
  return { _key: id.replace(/-/g, ''), holdId: id, expiresAt: new Date(now + HOLD_MINUTES * 60_000).toISOString() }
}

/** Holds to keep after removing one hold (and any that have run out). */
export function holdsWithout(holds: Hold[] | undefined, holdId: string | undefined, now: number): Hold[] {
  return activeHolds(holds, now).filter((h) => h.holdId !== holdId)
}
