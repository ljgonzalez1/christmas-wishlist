import { TUNING } from '#shared/config/tuning'
/** A raw part of a multipart/form-data body. */
export interface MultipartPart {
  name: string
  filename?: string
  contentType?: string
  data: Buffer
}

const MAX_PARTS = TUNING.serverCoreHttpMultipartParser.MAX_PARTS
const MAX_HEADER_BYTES = TUNING.serverCoreHttpMultipartParser.MAX_HEADER_BYTES

interface PartBoundary {
  part: MultipartPart
  nextPosition: number
}

function readPartHeaders(headers: string): Omit<MultipartPart, 'data'> | null {
  const disposition = /content-disposition:\s*form-data;([^\r\n]*)/i.exec(headers)?.[1] ?? ''
  const name = /\bname="([^"]{1,64})"/i.exec(disposition)?.[1]
  if (!name) return null
  return {
    name,
    filename: /\bfilename="([^"]{0,255})"/i.exec(disposition)?.[1],
    contentType: /content-type:\s*([^\r\n;]{1,100})/i.exec(headers)?.[1]?.trim(),
  }
}

function readPart(body: Buffer, delimiter: Buffer, start: number): PartBoundary | null {
  const position = body[start] === 0x0D && body[start + 1] === 0x0A ? start + 2 : start
  const headerEnd = body.indexOf('\r\n\r\n', position)
  if (headerEnd < 0 || headerEnd - position > MAX_HEADER_BYTES) return null
  const nextDelimiter = body.indexOf(delimiter, headerEnd + 4)
  const headers = readPartHeaders(body.toString('utf8', position, headerEnd))
  if (nextDelimiter < 0 || !headers) return null
  const data = body.subarray(headerEnd + 4, Math.max(headerEnd + 4, nextDelimiter - 2))
  return { part: { ...headers, data }, nextPosition: nextDelimiter }
}

/**
 * Parses multipart/form-data on the Buffer itself (indexOf/subarray, no copies): the generic parser exhausts V8's
 * heap with photos of a few MB in small containers. null when the body is malformed.
 */
export function parseMultipartBody(body: Buffer, boundary: string): MultipartPart[] | null {
  const delimiter = Buffer.from(`--${boundary}`)
  const parts: MultipartPart[] = []
  let position = body.indexOf(delimiter)
  if (position < 0) return null
  for (;;) {
    position += delimiter.length
    // "--" after the delimiter ends the body
    if (body[position] === 0x2D && body[position + 1] === 0x2D) return parts
    const boundaryRead = readPart(body, delimiter, position)
    if (!boundaryRead || parts.length >= MAX_PARTS) return null
    parts.push(boundaryRead.part)
    position = boundaryRead.nextPosition
  }
}
