import Link from 'next/link'
import { LOCATION, NAV } from './site'

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        Kee Gallery
        <span className="brand-dot" aria-hidden="true" />
        <span className="label">{LOCATION}</span>
      </Link>
      <nav className="site-nav" aria-label="Main">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
