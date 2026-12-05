import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { UPLOAD_MAX_BYTES } from '#shared/constants/limits'
import type { MessageKey } from '#shared/i18n/message-types'
import { sanitizeText } from '#shared/text/sanitize-text'
import { photoMetadataSchema, type PhotoMetadata } from '#shared/validation/photo'
import { BadRequestError, PayloadTooLargeError, UnsupportedMediaTypeError } from '../errors/app-errors'
import { parseMultipartBody, type MultipartPart } from './multipart-parser'
import { cleanReceivedPayload } from './received-payload'

export interface UploadedFile {
  data: Buffer
  contentType: string
  filename: string
}

/** A form with a JSON "data" field, at most one file and optional photo metadata. */
export interface MultipartForm {
  data: unknown
  file: UploadedFile | null
  photoMetadata: PhotoMetadata | null
}

/** What the form may carry and how a violation is reported. Defaults fit a photo upload. */
export interface MultipartFormOptions {
  fileField: string
  maxBytes?: number
  tooLargeMessage?: MessageKey
  extraFileMessage?: MessageKey
}

const OVERHEAD_BYTES = TUNING.serverCoreHttpMultipartForm.OVERHEAD_BYTES
const BOUNDARY_PATTERN = /^[A-Za-z0-9'()+_,\-./:=? ]{1,70}$/

function readBoundary(event: H3Event): string {
  const contentType = getRequestHeader(event, 'content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) throw new UnsupportedMediaTypeError('errors.multipartExpected')
  const match = /boundary=(?:"([^"]{1,70})"|([^;\s]{1,70}))/i.exec(contentType)
  const boundary = match?.[1] ?? match?.[2]
  if (!boundary || !BOUNDARY_PATTERN.test(boundary)) throw new BadRequestError('errors.badForm')
  return boundary
}

async function readLimitedBody(event: H3Event, maxBytes: number, tooLargeMessage: MessageKey): Promise<Buffer> {
  if (Number(getRequestHeader(event, 'content-length') ?? 0) > maxBytes + OVERHEAD_BYTES) throw new PayloadTooLargeError(tooLargeMessage)
  const raw = await readRawBody(event, false)
  if (!raw || !raw.length) throw new BadRequestError('errors.emptyForm')
  if (raw.length > maxBytes + OVERHEAD_BYTES) throw new PayloadTooLargeError(tooLargeMessage)
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
}

function parseJsonPart(part: MultipartPart): unknown {
  if (part.data.length > 100_000) throw new PayloadTooLargeError('errors.dataTooLarge')
  let parsed: unknown
  try {
    parsed = JSON.parse(part.data.toString('utf8'))
  }
  catch {
    throw new BadRequestError('errors.badJson')
  }
  return cleanReceivedPayload(parsed)
}

/** Invalid or oversized metadata is ignored (it is optional). */
function parsePhotoMetadata(part: MultipartPart): PhotoMetadata | null {
  if (part.data.length > 4000) return null
  try {
    const parsed = photoMetadataSchema.safeParse(JSON.parse(part.data.toString('utf8')))
    return parsed.success ? parsed.data : null
  }
  catch {
    return null
  }
}

function convertToUploadedFile(part: MultipartPart): UploadedFile {
  return { data: part.data, contentType: (part.contentType ?? '').toLowerCase(), filename: sanitizeText(part.filename).slice(0, 120) }
}

function assembleForm(parts: MultipartPart[], fileField: string, extraFileMessage: MessageKey): MultipartForm {
  const form: MultipartForm = { data: {}, file: null, photoMetadata: null }
  for (const part of parts) {
    const isFile = part.filename !== undefined
    if (part.name === 'photoMeta' && !isFile) form.photoMetadata = parsePhotoMetadata(part)
    else if (part.name === 'data' && !isFile) form.data = parseJsonPart(part)
    else if (part.name === fileField && isFile && !form.file) form.file = convertToUploadedFile(part)
    else throw new BadRequestError(part.name === fileField ? extraFileMessage : 'errors.unexpectedField')
  }
  return form
}

export async function readMultipartForm(event: H3Event, options: MultipartFormOptions): Promise<MultipartForm> {
  const boundary = readBoundary(event)
  const body = await readLimitedBody(event, options.maxBytes ?? UPLOAD_MAX_BYTES, options.tooLargeMessage ?? 'errors.imageTooLarge')
  const parts = parseMultipartBody(body, boundary)
  if (!parts) throw new BadRequestError('errors.badForm')
  return assembleForm(parts, options.fileField, options.extraFileMessage ?? 'errors.oneImage')
}
