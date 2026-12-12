'use client'

import dynamic from 'next/dynamic'

// The upload tool reads the saved passcode from localStorage, so it renders in the browser only.
const UploadTool = dynamic(() => import('./UploadTool'), { ssr: false })

export default function ClientOnly() {
  return <UploadTool />
}
