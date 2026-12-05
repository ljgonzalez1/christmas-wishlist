import { request as requestHttp, type IncomingMessage } from 'node:http'
import { request as requestHttps } from 'node:https'
import { WATCH } from '#shared/config/watch'

/** What a route answered: the status and the start of the body (enough to recognise the app). */
export interface HttpAnswer {
  status: number
  contentType: string
  bodyStart: string
}

export interface HttpProbeOptions {
  /** Host header to send (the internal route pretends to be the main site address, so pages behave as in public) */
  hostHeader?: string
  accept: string
  /** Extra headers (the internal key for the app's own internal routes) */
  headers?: Record<string, string>
}

const BODY_START_BYTES = 4_096

function readBodyStart(response: IncomingMessage, resolve: (answer: HttpAnswer) => void): void {
  const chunks: Buffer[] = []
  let received = 0
  const finish = (): void => resolve({
    status: response.statusCode ?? 0,
    contentType: String(response.headers['content-type'] ?? ''),
    bodyStart: Buffer.concat(chunks).toString('utf8'),
  })
  response.on('data', (chunk: Buffer) => {
    if (received >= BODY_START_BYTES) return
    chunks.push(chunk)
    received += chunk.length
    if (received >= BODY_START_BYTES) {
      finish()
      response.destroy()
    }
  })
  response.on('end', finish)
  response.on('error', finish)
}

/** One GET with node:http (fetch cannot set Host) and a hard time limit; redirects are not followed. */
export function fetchForProbe(url: URL, options: HttpProbeOptions): Promise<HttpAnswer> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? requestHttps : requestHttp
    const headers: Record<string, string> = { 'accept': options.accept, 'user-agent': 'lista-navidena-sentinel', 'cache-control': 'no-cache' }
    Object.assign(headers, options.headers)
    if (options.hostHeader) headers.host = options.hostHeader
    const outgoing = send(url, { method: 'GET', headers, timeout: WATCH.probeTimeoutMs }, response => readBodyStart(response, resolve))
    outgoing.on('timeout', () => outgoing.destroy(new Error(`no answer within ${WATCH.probeTimeoutMs} ms`)))
    outgoing.on('error', reject)
    outgoing.end()
  })
}
