import Script from 'next/script'
import SiteFooter from '../components/SiteFooter'
import SiteHeader from '../components/SiteHeader'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      {/* Vercel Web Analytics for the public pages (not Studio or the upload page).
          It starts counting once Web Analytics is switched on for the project in Vercel. */}
      <Script id="vercel-analytics-queue" strategy="afterInteractive">
        {`window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };`}
      </Script>
      <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />
    </div>
  )
}
