import Link from 'next/link'
import { getNav } from './nav'
import { LOCATION } from './site'

export default async function SiteHeader() {
  const nav = await getNav()
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        Kee Gallery
        <span className="brand-dot" aria-hidden="true" />
        <span className="label">{LOCATION}</span>
      </Link>
      <nav className="site-nav" aria-label="Main">
        {nav.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
