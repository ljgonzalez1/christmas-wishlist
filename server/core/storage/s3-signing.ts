import { createHash, createHmac } from 'node:crypto'

/**
 * AWS Signature Version 4 for S3 (the same scheme every S3-compatible server accepts): the request's method, path,
 * query, headers and payload hash are signed with a key derived from the secret, the day, the region and "s3".
 */
export interface SigningInput {
  method: string
  url: URL
  /** Lower-case header names → values; host, x-amz-date and x-amz-content-sha256 are added */
  headers: Record<string, string>
  payloadHash: string
  accessKey: string
  secretKey: string
  region: string
  now: Date
}

export const EMPTY_PAYLOAD_HASH = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const ALGORITHM = 'AWS4-HMAC-SHA256'
const SERVICE = 's3'

export function hashPayload(payload: Buffer | string): string {
  return createHash('sha256').update(payload).digest('hex')
}

function computeHmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest()
}

/** RFC 3986 encoding (S3 keeps "/" in paths and encodes everything else that is not unreserved). */
function encodeUriComponentStrict(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
}

function buildCanonicalPath(url: URL): string {
  return url.pathname.split('/').map(segment => encodeUriComponentStrict(decodeURIComponent(segment))).join('/') || '/'
}

function buildCanonicalQuery(url: URL): string {
  return [...url.searchParams.entries()]
    .map(([name, value]) => [encodeUriComponentStrict(name), encodeUriComponentStrict(value)] as const)
    .sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
}

function formatAmzDate(now: Date): string {
  return now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** The headers to send: the given ones plus host, x-amz-date, x-amz-content-sha256 and authorization. */
export function signS3Request(input: SigningInput): Record<string, string> {
  const amzDate = formatAmzDate(input.now)
  const day = amzDate.slice(0, 8)
  const headers: Record<string, string> = { ...input.headers, 'host': input.url.host, 'x-amz-date': amzDate, 'x-amz-content-sha256': input.payloadHash }
  const names = Object.keys(headers).map(name => name.toLowerCase()).sort()
  const canonicalHeaders = names.map(name => `${name}:${String(headers[name]).trim().replace(/\s+/g, ' ')}\n`).join('')
  const signedHeaders = names.join(';')
  const canonicalRequest = [input.method, buildCanonicalPath(input.url), buildCanonicalQuery(input.url), canonicalHeaders, signedHeaders, input.payloadHash].join('\n')
  const scope = `${day}/${input.region}/${SERVICE}/aws4_request`
  const stringToSign = [ALGORITHM, amzDate, scope, hashPayload(canonicalRequest)].join('\n')
  const signingKey = computeHmac(computeHmac(computeHmac(computeHmac(`AWS4${input.secretKey}`, day), input.region), SERVICE), 'aws4_request')
  const signature = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex')
  const { host: _host, ...sentHeaders } = headers
  return { ...sentHeaders, authorization: `${ALGORITHM} Credential=${input.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` }
}

export interface PresignInput {
  url: URL
  accessKey: string
  secretKey: string
  region: string
  now: Date
  expiresSeconds: number
}

/**
 * 16.12.0: a GET address that carries its own signature in the query string (valid `expiresSeconds`; only the host
 * is signed, the payload is not). The query is returned exactly as it was signed (RFC 3986), so nothing re-encodes
 * it on the way. Only the container's front proxy ever uses one (a backup's download): never a browser, never a log.
 */
export function signS3Address(input: PresignInput): string {
  const amzDate = formatAmzDate(input.now)
  const day = amzDate.slice(0, 8)
  const scope = `${day}/${input.region}/${SERVICE}/aws4_request`
  const url = new URL(input.url)
  url.search = ''
  url.searchParams.set('X-Amz-Algorithm', ALGORITHM)
  url.searchParams.set('X-Amz-Credential', `${input.accessKey}/${scope}`)
  url.searchParams.set('X-Amz-Date', amzDate)
  url.searchParams.set('X-Amz-Expires', String(input.expiresSeconds))
  url.searchParams.set('X-Amz-SignedHeaders', 'host')
  const path = buildCanonicalPath(url)
  const query = buildCanonicalQuery(url)
  const canonicalRequest = ['GET', path, query, `host:${url.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const stringToSign = [ALGORITHM, amzDate, scope, hashPayload(canonicalRequest)].join('\n')
  const signingKey = computeHmac(computeHmac(computeHmac(computeHmac(`AWS4${input.secretKey}`, day), input.region), SERVICE), 'aws4_request')
  const signature = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex')
  return `${url.origin}${path}?${query}&X-Amz-Signature=${signature}`
}
