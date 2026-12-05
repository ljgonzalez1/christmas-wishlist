import type { H3Event } from 'h3'
import { isHttpsRequest } from './client-info'
import { getRequestHost } from './hosts'

const ORIGIN_PATTERN = /^https?:\/\/[^/\s]{1,300}$/

/**
 * The page a request is for: its Origin header (a page calling the API on another host), otherwise the address the
 * browser used (through trusted proxies; server rendering forwards the page's own).
 */
export function readPageOrigin(event: H3Event): string {
  const origin = (getRequestHeader(event, 'origin') ?? '').toLowerCase()
  if (ORIGIN_PATTERN.test(origin)) return origin
  return `${isHttpsRequest(event) ? 'https' : 'http'}://${getRequestHost(event)}`
}
