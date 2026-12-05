import { createHash } from 'node:crypto'
import type { StorageConnection } from '#shared/contracts/infrastructure'
import { EMPTY_PAYLOAD_HASH, hashPayload, signS3Request } from './s3-signing'

/**
 * The few S3 calls the app needs, over fetch: objects (put, get, delete, list) and buckets (exists, create).
 * Every call names its bucket: the app keeps four (assets, profiles, gifts, app) on one connection.
 */
const REQUEST_TIMEOUT_MS = 15_000
const NOT_FOUND = 404
const LIST_PAGE_SIZE = 1000

export class StorageError extends Error {}

export type S3Connection = Pick<StorageConnection, 'endpoint' | 'region' | 'accessKey' | 'secretKey' | 'forcePathStyle'>

export interface StoredObject {
  key: string
  bytes: number
  modifiedAt: Date
}

function buildUrl(connection: S3Connection, bucket: string, key: string, query: Record<string, string> = {}): URL {
  const endpoint = new URL(connection.endpoint)
  const encodedKey = key.split('/').map(encodeURIComponent).join('/')
  const url = connection.forcePathStyle
    ? new URL(`${endpoint.origin}/${bucket}${key ? `/${encodedKey}` : '/'}`)
    : new URL(`${endpoint.protocol}//${bucket}.${endpoint.host}/${encodedKey}`)
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value)
  return url
}

/** "<Code>NoSuchBucket</Code><Message>…</Message>" → "NoSuchBucket: …". */
function describeS3Failure(status: number, body: string): string {
  const code = /<Code>([^<]{1,80})<\/Code>/.exec(body)?.[1]
  const detail = /<Message>([^<]{1,200})<\/Message>/.exec(body)?.[1]
  return [`HTTP ${status}`, code, detail].filter(Boolean).join(': ')
}

export interface S3Call {
  method: string
  bucket: string
  key: string
  query?: Record<string, string>
  body?: Buffer
  contentType?: string
  /** Extra signed headers (a byte range, 16.7.0) */
  headers?: Record<string, string>
  /** Longer for the backups' big transfers (16.7.0) */
  timeoutMs?: number
}

export async function sendS3Request(connection: S3Connection, call: S3Call): Promise<Response> {
  const url = buildUrl(connection, call.bucket, call.key, call.query)
  const headers = signS3Request({
    method: call.method, url, headers: { ...call.headers, ...(call.contentType ? { 'content-type': call.contentType } : {}) },
    payloadHash: call.body ? hashPayload(call.body) : EMPTY_PAYLOAD_HASH,
    accessKey: connection.accessKey, secretKey: connection.secretKey, region: connection.region || 'us-east-1', now: new Date(),
  })
  return await fetch(url, { method: call.method, headers, body: call.body ? new Uint8Array(call.body) : undefined, signal: AbortSignal.timeout(call.timeoutMs ?? REQUEST_TIMEOUT_MS) })
}

export async function assertSuccess(response: Response, allowNotFound = false): Promise<void> {
  if (response.ok || (allowNotFound && response.status === NOT_FOUND)) return
  throw new StorageError(describeS3Failure(response.status, await response.text().catch(() => '')))
}

export async function putObject(connection: S3Connection, bucket: string, key: string, data: Buffer, contentType: string): Promise<void> {
  await assertSuccess(await sendS3Request(connection, { method: 'PUT', bucket, key, body: data, contentType }))
}

/** The object's bytes, or null when it does not exist (or exceeds the limit, so it was not written by this app). */
export async function getObject(connection: S3Connection, bucket: string, key: string, maxBytes: number): Promise<Buffer | null> {
  const response = await sendS3Request(connection, { method: 'GET', bucket, key })
  if (response.status === NOT_FOUND) return null
  await assertSuccess(response)
  if (Number(response.headers.get('content-length') ?? 0) > maxBytes) return null
  const data = Buffer.from(await response.arrayBuffer())
  return data.length > maxBytes ? null : data
}

export async function deleteObject(connection: S3Connection, bucket: string, key: string): Promise<void> {
  await assertSuccess(await sendS3Request(connection, { method: 'DELETE', bucket, key }), true)
}

function decodeXml(value: string): string {
  return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&amp;/g, '&')
}

/** One page of ListObjectsV2 under a prefix; `next` continues it (null at the end). */
export async function listObjects(connection: S3Connection, bucket: string, prefix: string, next: string | null = null): Promise<{ objects: StoredObject[], next: string | null }> {
  const query: Record<string, string> = { 'list-type': '2', 'max-keys': String(LIST_PAGE_SIZE), 'prefix': prefix }
  if (next) query['continuation-token'] = next
  const response = await sendS3Request(connection, { method: 'GET', bucket, key: '', query })
  await assertSuccess(response)
  const body = await response.text()
  const objects = [...body.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, item = '']) => ({
    key: decodeXml(/<Key>([\s\S]*?)<\/Key>/.exec(item)?.[1] ?? ''),
    bytes: Number(/<Size>(\d+)<\/Size>/.exec(item)?.[1] ?? 0),
    modifiedAt: new Date(/<LastModified>([^<]+)<\/LastModified>/.exec(item)?.[1] ?? 0),
  })).filter(object => object.key)
  const isTruncated = /<IsTruncated>true<\/IsTruncated>/.test(body)
  const token = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(body)?.[1]
  return { objects, next: isTruncated && token ? decodeXml(token) : null }
}

/** Whether the bucket exists and these keys may use it. */
export async function hasBucket(connection: S3Connection, bucket: string): Promise<boolean> {
  const response = await sendS3Request(connection, { method: 'HEAD', bucket, key: '' })
  if (response.status === NOT_FOUND) return false
  await assertSuccess(response)
  return true
}

/** Creates the bucket (the keys need the right to; the bundled Garage gives it to the app's key). */
export async function createBucket(connection: S3Connection, bucket: string): Promise<void> {
  const region = connection.region || 'us-east-1'
  const body = region === 'us-east-1' ? undefined : Buffer.from(`<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${region}</LocationConstraint></CreateBucketConfiguration>`)
  const response = await sendS3Request(connection, { method: 'PUT', bucket, key: '', body, contentType: body ? 'application/xml' : undefined })
  // Already there and ours: fine
  if (response.status === 409 && /BucketAlreadyOwnedByYou/.test(await response.clone().text().catch(() => ''))) return
  await assertSuccess(response)
}

const WEBSITE_CONFIGURATION = '<WebsiteConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IndexDocument><Suffix>index.html</Suffix></IndexDocument></WebsiteConfiguration>'

/**
 * 16.12.0: the bucket answers on the storage's website endpoint (the bundled Garage's port 3902, never published:
 * only the app container's front proxy reaches it), where any file is read by its key without signing. Idempotent.
 */
export async function openBucketWebsite(connection: S3Connection, bucket: string): Promise<void> {
  const body = Buffer.from(WEBSITE_CONFIGURATION)
  const headers = { 'content-md5': createHash('md5').update(body).digest('base64') }
  await assertSuccess(await sendS3Request(connection, { method: 'PUT', bucket, key: '', query: { website: '' }, body, contentType: 'application/xml', headers }))
}
