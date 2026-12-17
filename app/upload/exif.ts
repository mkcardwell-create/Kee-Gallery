/**
 * Read the "date taken" (EXIF DateTimeOriginal, falling back to DateTime) from a JPEG.
 * Returns YYYY-MM-DD, or null if the file has no such date.
 */
export async function photoDate(file: File): Promise<string | null> {
  try {
    const view = new DataView(await file.slice(0, 256 * 1024).arrayBuffer())
    if (view.getUint16(0) !== 0xffd8) return null // not a JPEG
    let offset = 2
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset)
      const size = view.getUint16(offset + 2)
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966) {
        return readTiff(view, offset + 10)
      }
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null
      offset += 2 + size
    }
  } catch {}
  return null
}

function readTiff(view: DataView, start: number): string | null {
  const little = view.getUint16(start) === 0x4949
  const u16 = (o: number) => view.getUint16(start + o, little)
  const u32 = (o: number) => view.getUint32(start + o, little)

  const tags = (ifd: number) => {
    const out = new Map<number, number>()
    const count = u16(ifd)
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12
      out.set(u16(entry), entry)
    }
    return out
  }
  const ascii = (entry: number) => {
    const len = u32(entry + 4)
    const at = len > 4 ? u32(entry + 8) : entry + 8
    let s = ''
    for (let i = 0; i < len - 1; i++) s += String.fromCharCode(view.getUint8(start + at + i))
    return s
  }
  const toDate = (s: string) => {
    const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(s)
    return m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}` : null
  }

  const ifd0 = tags(u32(4))
  const exifPointer = ifd0.get(0x8769)
  if (exifPointer !== undefined) {
    const original = tags(u32(exifPointer + 8)).get(0x9003)
    const date = original !== undefined ? toDate(ascii(original)) : null
    if (date) return date
  }
  const modified = ifd0.get(0x0132)
  return modified !== undefined ? toDate(ascii(modified)) : null
}
