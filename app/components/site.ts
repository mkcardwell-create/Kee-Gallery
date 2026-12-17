// Pages shown in the menu at launch. Kee Edition, $1 More, Artists and the
// print shop stay hidden until there is something to sell.
export const NAV = [
  { label: 'Dispatch', href: '/dispatch' },
  { label: 'Essays', href: '/essays' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
]

export const LOCATION = 'Memphis, Tennessee'

export const PHOTOGRAPHER = 'Michael Cardwell'

// Added to the menu automatically once a print, Kee Edition or drop is published.
export const SHOP_NAV_ITEM = { label: 'Print Shop', href: '/prints' }

/** Link to the contact form, set to a print inquiry with the print named in the message. */
export function inquireHref(what: string) {
  return `/contact?topic=print&print=${encodeURIComponent(what)}`
}

export function formatDate(date?: string) {
  if (!date) return ''
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function titleCase(s?: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
}

// Dispatches dated after today stay hidden, so a queue of future-dated ones
// comes out one a day. "Today" is Memphis time.
export const SITE_TIME_ZONE = 'America/Chicago'

export function siteToday() {
  // en-CA formats as YYYY-MM-DD
  return new Date().toLocaleDateString('en-CA', { timeZone: SITE_TIME_ZONE })
}
