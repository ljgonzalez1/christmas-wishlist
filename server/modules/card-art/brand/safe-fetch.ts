import { lookup } from 'node:dns/promises'
import { request as requestHttp, type IncomingMessage } from 'node:http'
import { request as requestHttps } from 'node:https'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import type { Readable } from 'node:stream'
import { isPublicAddress } from './public-address'

/**
 * Fetching a page or image of a link a member typed, safely: http(s) on the standard ports only, every name
 * resolved and checked to be public BEFORE connecting (and the connection pinned to that checked address, so the
 * name cannot be swapped for an internal one in between), each redirect checked again, size and time capped.
 */
export interface FetchedResource {
  url: string
  status: number
  contentType: string
  body: Buffer
}

export interface FetchLimits {
  maxBytes: number
  timeoutMs: number
  accept: string
  /** Keep the first maxBytes instead of failing (a page: what matters is in its head) */
  isTruncationAllowed?: boolean
}

const MAX_REDIRECTS = 4
const ALLOWED_PORTS = new Set(['', '80', '443'])
const MAX_HEADER_BYTES = 256 * 1024
const USER_AGENT = 'Mozilla/5.0 (compatible; ListaNavidena/16.0; +gift-card-preview)'

export class BlockedFetchError extends Error {}

async function resolvePublicAddress(hostname: string): Promise<{ address: string, family: number }> {
  const bare = hostname.replace(/^\[|\]$/g, '')
  const resolved = await lookup(bare, { all: true, verbatim: true })
  if (!resolved.length || resolved.some(entry => !isPublicAddress(entry.address))) throw new BlockedFetchError(`not a public address: ${bare}`)
  return resolved[0]!
}

function decodeBody(response: IncomingMessage): Readable {
  const encoding = String(response.headers['content-encoding'] ?? '').toLowerCase()
  if (encoding === 'gzip' || encoding === 'x-gzip') return response.pipe(createGunzip())
  if (encoding === 'deflate') return response.pipe(createInflate())
  if (encoding === 'br') return response.pipe(createBrotliDecompress())
  return response
}

async function readCapped(stream: Readable, limits: FetchLimits): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of stream) {
    chunks.push(chunk as Buffer)
    size += (chunk as Buffer).length
    if (size <= limits.maxBytes) continue
    stream.destroy()
    if (!limits.isTruncationAllowed) throw new BlockedFetchError('too large')
    return Buffer.concat(chunks).subarray(0, limits.maxBytes)
  }
  return Buffer.concat(chunks)
}

function requestOnce(target: URL, address: { address: string, family: number }, limits: FetchLimits, signal: AbortSignal): Promise<IncomingMessage> {
  const send = target.protocol === 'https:' ? requestHttps : requestHttp
  return new Promise((resolve, reject) => {
    const outgoing = send(target, {
      method: 'GET',
      signal,
      // Some shops send very long headers (a 16 KB Content-Security-Policy): Node's default limit is 16 KB
      maxHeaderSize: MAX_HEADER_BYTES,
      headers: { 'user-agent': USER_AGENT, 'accept': limits.accept, 'accept-encoding': 'gzip, deflate, br', 'accept-language': 'es-CL,es;q=0.9,en;q=0.8' },
      // Pinned to the address that was checked (the certificate is still verified against the name)
      lookup: (_hostname, options, callback) => {
        if ((options as { all?: boolean }).all) callback(null, [address])
        else callback(null, address.address, address.family)
      },
    }, resolve)
    outgoing.on('error', reject)
    outgoing.end()
  })
}

function checkTarget(url: URL): void {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new BlockedFetchError('only http and https')
  if (!ALLOWED_PORTS.has(url.port)) throw new BlockedFetchError('only the standard ports')
  if (url.username || url.password) throw new BlockedFetchError('no credentials in links')
}

/** GET with redirects (each one checked), decompressed, at most maxBytes. */
export async function fetchPublicResource(link: string, limits: FetchLimits): Promise<FetchedResource> {
  const signal = AbortSignal.timeout(limits.timeoutMs)
  let target = new URL(link)
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    checkTarget(target)
    const response = await requestOnce(target, await resolvePublicAddress(target.hostname), limits, signal)
    const status = response.statusCode ?? 0
    const location = response.headers.location
    if (status >= 300 && status < 400 && location) {
      response.resume()
      target = new URL(location, target)
      continue
    }
    const body = await readCapped(decodeBody(response), limits)
    return { url: target.toString(), status, contentType: String(response.headers['content-type'] ?? '').toLowerCase(), body }
  }
  throw new BlockedFetchError('too many redirects')
}
