import { TUNING } from '../config/tuning'
import { removeHiddenCharacters } from './invisible-characters'

const UNSAFE_URL_CHARACTERS = /[<>"'`\s\\]/
const URL_MAX_LENGTH = TUNING.sharedTextUrl.URL_MAX_LENGTH

function parseUrl(candidate: string): URL | null {
  try {
    return new URL(candidate)
  }
  catch {
    return null
  }
}

function isSafeWebUrl(url: URL): boolean {
  const isWeb = url.protocol === 'http:' || url.protocol === 'https:'
  const hasHost = url.hostname.includes('.') && url.hostname.length <= 253
  return isWeb && hasHost && !url.username && !url.password && !UNSAFE_URL_CHARACTERS.test(url.href)
}

/** A safe external link (http/https, no credentials, bounded length) or null. "example.com" gets https://. */
export function sanitizeUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const raw = removeHiddenCharacters(input).trim()
  if (!raw || raw.length > URL_MAX_LENGTH || UNSAFE_URL_CHARACTERS.test(raw)) return null
  const url = parseUrl(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`)
  return url && isSafeWebUrl(url) ? url.href : null
}

/** A path inside this site ("/me/abc?x=1"), never "//other.host". */
export function isInternalPath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//') && /^\/[A-Za-z0-9/_.\-?=&%~]*$/.test(value)
}

const BLOB_URL = /^blob:https?:\/\/[^\s"'<>`\\]+$/

/**
 * Where an <img> may load from: a path of this site, an http(s) address (photo hosts) or an object URL of this page
 * (previews). Anything else (javascript:, data:, odd characters) is refused.
 */
export function isSafeImageSource(value: string): boolean {
  if (value.length > URL_MAX_LENGTH) return false
  if (isInternalPath(value) || BLOB_URL.test(value)) return true
  const url = parseUrl(value)
  return url !== null && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password && !UNSAFE_URL_CHARACTERS.test(value)
}
