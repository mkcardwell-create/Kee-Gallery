import type { Metadata } from 'next'

import ClientOnly from './ClientOnly'
import './upload.css'

export const metadata: Metadata = {
  title: 'Upload',
  robots: { index: false, follow: false },
}

export default function UploadPage() {
  return <ClientOnly />
}
