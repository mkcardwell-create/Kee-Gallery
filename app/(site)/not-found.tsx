import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="page-intro" style={{ minHeight: '50vh', borderBottom: 'none' }}>
      <p className="label label-moss">Not here</p>
      <h1>This page has wandered off.</h1>
      <Link href="/" className="text-link">Back to the gallery →</Link>
    </div>
  )
}
