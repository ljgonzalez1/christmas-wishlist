import type { H3Event } from 'h3'

export function sendText(event: H3Event, body: string, maxAgeSeconds = 3600, contentType = 'text/plain; charset=utf-8'): string {
  setResponseHeader(event, 'content-type', contentType)
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAgeSeconds}`)
  return body
}
