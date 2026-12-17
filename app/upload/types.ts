// Shared between the /upload page and the /api/upload route.

export const UPLOAD_TYPES = {
  dispatch: { label: 'Dispatch', hint: 'One photo per dispatch: queued one a day, or as drafts', collection: false },
  print: { label: 'Print Shop', hint: 'One draft print per image', collection: false },
  keeEdition: { label: 'Kee Edition', hint: 'One draft edition per image', collection: false },
  drop: { label: '$1 More Drop', hint: 'One draft drop per image', collection: false },
  essay: { label: 'Essay', hint: 'Photos go into one essay story, in order: write the words between them in Studio', collection: true },
  project: { label: 'Project', hint: 'All images go into one project draft', collection: true },
} as const

export type UploadType = keyof typeof UPLOAD_TYPES

export function isUploadType(v: unknown): v is UploadType {
  return typeof v === 'string' && v in UPLOAD_TYPES
}

// Vercel rejects request bodies over 4.5 MB, so the page shrinks anything bigger first.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
