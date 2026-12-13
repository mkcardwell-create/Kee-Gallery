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

// Turn on when prints and Kee Editions go on sale.
export const SHOP_OPEN = false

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
