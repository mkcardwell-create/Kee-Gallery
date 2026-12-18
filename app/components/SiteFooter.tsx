import Link from 'next/link'
import { client } from '@/sanity/lib/client'
import { dropsOpenQuery, siteSettingsQuery } from '@/sanity/lib/queries'
import { getNav } from './nav'
import { LOCATION } from './site'
import NewsletterSignup from './NewsletterSignup'
import { mailerliteAction } from './newsletter'

export default async function SiteFooter() {
  const [settings, nav, dropsOpen] = await Promise.all([
    client.fetch(siteSettingsQuery, {}, { next: { revalidate: 60 } }),
    getNav(),
    client.fetch<boolean>(dropsOpenQuery, {}, { next: { revalidate: 60 } }).catch(() => false),
  ])
  const instagram = instagramUrl(settings?.instagram)
  const signupOpen = Boolean(mailerliteAction())
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <div className="brand">Kee Gallery</div>
          <div className="label" style={{ marginTop: 6 }}>{LOCATION}</div>
          <p style={{ fontStyle: 'italic', marginTop: '1rem', lineHeight: 1.9 }}>
            Photographs and the stories behind them.
          </p>
          {signupOpen && (
            <div style={{ marginTop: '1.75rem', maxWidth: 420 }}>
              <NewsletterSignup compact />
            </div>
          )}
        </div>
        <div className="footer-links">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
          {dropsOpen && <Link href="/prints#drops">$1 More</Link>}
          {instagram && (
            <a href={instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
        </div>
      </div>
      <div className="footer-base">
        <span>© {new Date().getFullYear()} Kee Gallery. All rights reserved.</span>
        <span>Shot on film. Printed with care.</span>
      </div>
    </footer>
  )
}

/** Accepts a full Instagram link, "instagram.com/name", "@name" or "name". */
function instagramUrl(value?: string) {
  const v = value?.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v
  if (/instagram\.com\//i.test(v)) return `https://${v.replace(/^\/+/, '')}`
  const handle = v.replace(/^@/, '')
  return /^[A-Za-z0-9._]+$/.test(handle) ? `https://www.instagram.com/${handle}/` : null
}
