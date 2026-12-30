// Checkout settings, read from environment variables (set in Vercel).
// Server-only: never import this from a client component.
//
// Michael's open decisions each have their own setting, listed in the README
// under "Kee Edition checkout". In test mode, any that aren't set yet fall back
// to clearly labelled test placeholders. In live mode, checkout stays closed
// (the Buy button goes back to the contact form) until every one is set.

import type { CheckoutMode } from './stock'

export function checkoutMode(): CheckoutMode {
  return process.env.CHECKOUT_MODE === 'live' ? 'live' : 'test'
}

export type CheckoutSettings = {
  mode: CheckoutMode
  /** Two-letter country codes Stripe accepts for the shipping address. CHECKOUT_SHIP_TO, e.g. "US" or "US,CA". */
  shipTo: string[]
  /** Flat shipping charge in cents; 0 means free shipping. CHECKOUT_SHIPPING_CENTS. */
  shippingCents: number
  /** Label buyers see for the shipping line. CHECKOUT_SHIPPING_LABEL. */
  shippingLabel: string
  /** Turn on Stripe Tax at checkout. CHECKOUT_SALES_TAX = "true" or "false". */
  collectSalesTax: boolean
  /** Shown above the Pay button, e.g. how long until it ships. CHECKOUT_TURNAROUND. */
  turnaroundLine: string
  /** Returns and refunds policy page. CHECKOUT_RETURNS_URL. */
  returnsUrl?: string
  /** Privacy policy page (Stripe also shows the one set in its Dashboard). CHECKOUT_PRIVACY_URL. */
  privacyUrl?: string
  /** Dynamic part of the card statement line, after the TWAY prefix. CHECKOUT_STATEMENT_SUFFIX. */
  statementSuffix: string
  /** Name shown on the checkout page before the edition title. */
  brand: string
}

const env = (name: string) => {
  const v = process.env[name]
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined
}

// Stripe: a suffix of 10 characters or fewer always fits with any prefix.
// Letters, numbers and spaces only; no < > \ ' " *.
const DEFAULT_STATEMENT_SUFFIX = 'KEEGALLERY'

function cleanSuffix(raw: string | undefined) {
  const s = (raw ?? DEFAULT_STATEMENT_SUFFIX)
    .toUpperCase()
    .replace(/[<>\\'"*]/g, '')
    .replace(/[^A-Z0-9 .&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 22)
  return /[A-Z]/.test(s) ? s : DEFAULT_STATEMENT_SUFFIX
}

function isHttpsUrl(v: string | undefined) {
  if (!v) return false
  try {
    return new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}

// Placeholders used only in test mode, worded so nobody mistakes them for real settings.
const TEST_PLACEHOLDERS = {
  shipTo: ['US'],
  shippingCents: 0,
  shippingLabel: 'Shipping (test placeholder, not set yet)',
  turnaroundLine: 'Test checkout. Shipping time and returns policy are not set yet.',
}

/**
 * Everything checkout needs, or the list of settings still missing.
 * Secret keys are checked for presence and test/live match only; they are never returned.
 */
export function checkoutSettings(): { ok: true; settings: CheckoutSettings } | { ok: false; missing: string[] } {
  const mode = checkoutMode()
  const missing: string[] = []

  const key = env('STRIPE_SECRET_KEY')
  if (!key) missing.push('STRIPE_SECRET_KEY')
  else if (mode === 'live' && !/^(sk|rk)_live_/.test(key)) missing.push('STRIPE_SECRET_KEY (live key needed when CHECKOUT_MODE=live)')
  else if (mode === 'test' && !/^(sk|rk)_test_/.test(key)) missing.push('STRIPE_SECRET_KEY (test key needed unless CHECKOUT_MODE=live)')
  if (!env('SANITY_API_WRITE_TOKEN')) missing.push('SANITY_API_WRITE_TOKEN')

  const shipToRaw = env('CHECKOUT_SHIP_TO')
  const shipTo = shipToRaw
    ?.split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z]{2}$/.test(c))
  const shippingRaw = env('CHECKOUT_SHIPPING_CENTS')
  const shippingCents = shippingRaw !== undefined && /^\d+$/.test(shippingRaw) ? Number(shippingRaw) : undefined
  const taxRaw = env('CHECKOUT_SALES_TAX')?.toLowerCase()
  const collectSalesTax = taxRaw === 'true' ? true : taxRaw === 'false' ? false : undefined
  const turnaroundLine = env('CHECKOUT_TURNAROUND')
  const returnsUrl = env('CHECKOUT_RETURNS_URL')
  const privacyUrl = env('CHECKOUT_PRIVACY_URL')

  if (mode === 'live') {
    if (!shipTo?.length) missing.push('CHECKOUT_SHIP_TO')
    if (shippingCents === undefined) missing.push('CHECKOUT_SHIPPING_CENTS')
    if (collectSalesTax === undefined) missing.push('CHECKOUT_SALES_TAX')
    if (!turnaroundLine) missing.push('CHECKOUT_TURNAROUND')
    if (!isHttpsUrl(returnsUrl)) missing.push('CHECKOUT_RETURNS_URL')
  }

  if (missing.length) return { ok: false, missing }

  return {
    ok: true,
    settings: {
      mode,
      shipTo: shipTo?.length ? shipTo : TEST_PLACEHOLDERS.shipTo,
      shippingCents: shippingCents ?? TEST_PLACEHOLDERS.shippingCents,
      shippingLabel:
        env('CHECKOUT_SHIPPING_LABEL') ??
        (shippingCents === undefined ? TEST_PLACEHOLDERS.shippingLabel : shippingCents === 0 ? 'Free shipping' : 'Shipping'),
      collectSalesTax: collectSalesTax ?? false,
      turnaroundLine: turnaroundLine ?? TEST_PLACEHOLDERS.turnaroundLine,
      returnsUrl: isHttpsUrl(returnsUrl) ? returnsUrl : undefined,
      privacyUrl: isHttpsUrl(privacyUrl) ? privacyUrl : undefined,
      statementSuffix: cleanSuffix(env('CHECKOUT_STATEMENT_SUFFIX')),
      brand: 'Kee Gallery',
    },
  }
}

/** True when the Buy button should start a checkout instead of opening the contact form. */
export function checkoutEnabled() {
  return checkoutSettings().ok
}

/** Address the thank-you and back links point at. */
export function siteUrl(request?: Request) {
  const configured = env('NEXT_PUBLIC_SITE_URL')
  if (configured) return configured.replace(/\/+$/, '')
  if (request) return new URL(request.url).origin
  return 'https://www.kee.gallery'
}
