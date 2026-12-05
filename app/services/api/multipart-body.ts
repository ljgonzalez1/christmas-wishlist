import type { PhotoMetadata } from '#shared/validation/photo'

/** An image ready to upload: the re-encoded file plus how it was obtained (never GPS). */
export interface ImageUpload {
  file: File
  metadata: PhotoMetadata | null
}

/** Multipart body understood by the API: a JSON "data" field, at most one file and its photo metadata. */
export function buildMultipartBody(data: unknown, fileField: string | null = null, upload: ImageUpload | null = null): FormData {
  const body = new FormData()
  body.append('data', JSON.stringify(data ?? {}))
  if (fileField && upload) {
    body.append(fileField, upload.file, upload.file.name)
    if (upload.metadata) body.append('photoMeta', JSON.stringify(upload.metadata))
  }
  return body
}

/** A plain file field (avatar, password dictionary) without JSON data. */
export function buildFileBody(fileField: string, file: File): FormData {
  const body = new FormData()
  body.append(fileField, file, file.name)
  return body
}
