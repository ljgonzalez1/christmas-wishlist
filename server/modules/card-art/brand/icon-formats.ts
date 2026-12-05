/** The best PNG inside a .ico file (modern favicons store PNG images in it; older bitmaps are skipped). */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47])
const ICO_HEADER = 6
const ICO_ENTRY = 16

export function extractIcoPng(data: Buffer): Buffer | null {
  if (data.length < ICO_HEADER || data.readUInt16LE(0) !== 0 || data.readUInt16LE(2) !== 1) return null
  const count = data.readUInt16LE(4)
  let best: { size: number, png: Buffer } | null = null
  for (let index = 0; index < count; index++) {
    const entry = ICO_HEADER + index * ICO_ENTRY
    if (entry + ICO_ENTRY > data.length) break
    const side = data[entry] || 256
    const length = data.readUInt32LE(entry + 8)
    const offset = data.readUInt32LE(entry + 12)
    if (offset + length > data.length || !data.subarray(offset, offset + 4).equals(PNG_SIGNATURE)) continue
    if (!best || side > best.size) best = { size: side, png: data.subarray(offset, offset + length) }
  }
  return best?.png ?? null
}

export function isSvgDocument(contentType: string, body: Buffer): boolean {
  return contentType.includes('svg') || /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(body.toString('utf8', 0, 600))
}

export function isIcoDocument(contentType: string, body: Buffer): boolean {
  return contentType.includes('icon') || (body.length > 4 && body.readUInt16LE(0) === 0 && body.readUInt16LE(2) === 1)
}
