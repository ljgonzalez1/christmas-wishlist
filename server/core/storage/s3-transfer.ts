import { createWriteStream } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import { once } from 'node:events'
import { assertSuccess, sendS3Request, StorageError, type S3Connection } from './s3-client'

/**
 * Big objects for the backups (16.7.0): a file uploaded in parts (multipart upload, aborted on any failure so no
 * half object is ever left), and an object read back in byte ranges (to a file, or chunk by chunk for a download).
 * Every part is signed with its own payload hash; nothing is held in memory beyond one part.
 */
const PART_BYTES = 16 * 1024 * 1024
const TRANSFER_TIMEOUT_MS = 5 * 60_000
const NOT_FOUND = 404

export async function headS3Object(connection: S3Connection, bucket: string, key: string): Promise<{ bytes: number } | null> {
  const response = await sendS3Request(connection, { method: 'HEAD', bucket, key })
  if (response.status === NOT_FOUND) return null
  await assertSuccess(response)
  return { bytes: Number(response.headers.get('content-length') ?? 0) }
}

async function startMultipartUpload(connection: S3Connection, bucket: string, key: string, contentType: string): Promise<string> {
  const response = await sendS3Request(connection, { method: 'POST', bucket, key, query: { uploads: '' }, contentType })
  await assertSuccess(response)
  const uploadId = /<UploadId>([^<]+)<\/UploadId>/.exec(await response.text())?.[1]
  if (!uploadId) throw new StorageError('Multipart upload not started (no UploadId)')
  return uploadId
}

async function completeMultipartUpload(connection: S3Connection, bucket: string, key: string, uploadId: string, etags: string[]): Promise<void> {
  const parts = etags.map((etag, index) => `<Part><PartNumber>${index + 1}</PartNumber><ETag>${etag}</ETag></Part>`).join('')
  const body = Buffer.from(`<CompleteMultipartUpload>${parts}</CompleteMultipartUpload>`)
  const response = await sendS3Request(connection, { method: 'POST', bucket, key, query: { uploadId }, body, contentType: 'application/xml', timeoutMs: TRANSFER_TIMEOUT_MS })
  await assertSuccess(response)
  // S3 may answer 200 and still report a failure in the body
  const answer = await response.text()
  if (/<Error>/.test(answer)) throw new StorageError(`Multipart upload not completed: ${/<Code>([^<]{1,80})<\/Code>/.exec(answer)?.[1] ?? 'unknown'}`)
}

/** Uploads a file of any size; `onProgress` gets the bytes as each part is accepted. */
export async function uploadFileToS3(connection: S3Connection, bucket: string, key: string, path: string, contentType: string, onProgress?: (bytes: number) => void): Promise<void> {
  const { size } = await stat(path)
  const handle = await open(path, 'r')
  try {
    const readPart = async (position: number, length: number): Promise<Buffer> => {
      const buffer = Buffer.alloc(length)
      const { bytesRead } = await handle.read(buffer, 0, length, position)
      if (bytesRead !== length) throw new StorageError('File changed while it was uploaded')
      return buffer
    }
    if (size <= PART_BYTES) {
      const body = await readPart(0, size)
      await assertSuccess(await sendS3Request(connection, { method: 'PUT', bucket, key, body, contentType, timeoutMs: TRANSFER_TIMEOUT_MS }))
      onProgress?.(size)
      return
    }
    const uploadId = await startMultipartUpload(connection, bucket, key, contentType)
    try {
      const etags: string[] = []
      for (let position = 0, partNumber = 1; position < size; position += PART_BYTES, partNumber++) {
        const body = await readPart(position, Math.min(PART_BYTES, size - position))
        const response = await sendS3Request(connection, { method: 'PUT', bucket, key, body, query: { partNumber: String(partNumber), uploadId }, timeoutMs: TRANSFER_TIMEOUT_MS })
        await assertSuccess(response)
        const etag = response.headers.get('etag')
        if (!etag) throw new StorageError('Multipart upload: a part got no ETag')
        etags.push(etag)
        onProgress?.(body.length)
      }
      await completeMultipartUpload(connection, bucket, key, uploadId, etags)
    }
    catch (error) {
      await sendS3Request(connection, { method: 'DELETE', bucket, key, query: { uploadId } }).catch(() => null)
      throw error
    }
  }
  finally {
    await handle.close().catch(() => {})
  }
}

/** The object in byte ranges (one range in memory at a time). */
export async function* readS3ObjectInRanges(connection: S3Connection, bucket: string, key: string, bytes: number): AsyncGenerator<Buffer> {
  for (let position = 0; position < bytes; position += PART_BYTES) {
    const end = Math.min(bytes, position + PART_BYTES) - 1
    const response = await sendS3Request(connection, { method: 'GET', bucket, key, headers: { range: `bytes=${position}-${end}` }, timeoutMs: TRANSFER_TIMEOUT_MS })
    await assertSuccess(response)
    const chunk = Buffer.from(await response.arrayBuffer())
    if (chunk.length !== end - position + 1) throw new StorageError('Object changed while it was read')
    yield chunk
  }
}

/** Downloads the object to a file (refused above `maxBytes`). @returns its size */
export async function downloadS3Object(connection: S3Connection, bucket: string, key: string, path: string, maxBytes: number, onProgress?: (bytes: number) => void): Promise<number> {
  const head = await headS3Object(connection, bucket, key)
  if (!head) throw new StorageError('Object not found')
  if (head.bytes > maxBytes) throw new StorageError('Object larger than allowed')
  const output = createWriteStream(path, { mode: 0o600 })
  try {
    for await (const chunk of readS3ObjectInRanges(connection, bucket, key, head.bytes)) {
      if (!output.write(chunk)) await once(output, 'drain')
      onProgress?.(chunk.length)
    }
  }
  finally {
    output.end()
    await once(output, 'close')
  }
  return head.bytes
}
