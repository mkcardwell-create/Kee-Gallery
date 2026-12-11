import Link from 'next/link'
import SiteFooter from './components/SiteFooter'
import SiteHeader from './components/SiteHeader'

export default function NotFound() {
  return (
    <div className="site">
      <SiteHeader />
      <main>
        <div className="page-intro" style={{ minHeight: '50vh', borderBottom: 'none' }}>
          <p className="label label-moss">Not here</p>
          <h1>This page has wandered off.</h1>
          <Link href="/" className="text-link">Back to the gallery →</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
