import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { siteSettingsQuery } from '@/sanity/lib/queries'
import { LOCATION, NAV } from './site'

export default async function SiteFooter() {
  const settings = await client.fetch(siteSettingsQuery, {}, { next: { revalidate: 60 } })
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <div className="brand">Kee Gallery</div>
          <div className="label" style={{ marginTop: 6 }}>{LOCATION}</div>
          <p style={{ fontStyle: 'italic', marginTop: '1rem', lineHeight: 1.9 }}>
            Photographs and the stories behind them.
          </p>
        </div>
        <div className="footer-links">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
          {settings?.instagram && (
            <a href={settings.instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
          {settings?.email && <a href={`mailto:${settings.email}`}>Contact</a>}
        </div>
      </div>
      <div className="footer-base">
        <span>© {new Date().getFullYear()} Kee Gallery. All rights reserved.</span>
        <span>Shot on film. Printed with care.</span>
      </div>
    </footer>
  )
}
