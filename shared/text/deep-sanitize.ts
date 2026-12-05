import { TUNING } from '../config/tuning'
import { JWT_PATTERN, TOKEN_PATTERN } from './identifiers'
import { removeHiddenCharacters } from './invisible-characters'
import { sanitizeText } from './sanitize-text'
import { isInternalPath, sanitizeUrl } from './url'

const LINK_FIELDS: ReadonlySet<string> = new Set(['url', 'avatarUrl', 'photoUrl', 'href', 'token', 'registrationToken'])
/**
 * Fields that are data, not text for people: only invisible characters go. The password policy's allowed symbols
 * include the space, "<" and ">" (free-text cleaning trimmed and removed them, so they never stayed saved). Every
 * place that renders them escapes them (Vue text bindings).
 */
const VERBATIM_FIELDS: ReadonlySet<string> = new Set(['allowedSymbols'])
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])
const MAX_DEPTH = TUNING.sharedTextDeepSanitize.MAX_DEPTH

function sanitizeLinkField(value: string): string | null {
  if (value.startsWith('/')) return isInternalPath(value) ? value : null
  if (TOKEN_PATTERN.test(value) || JWT_PATTERN.test(value)) return value
  return sanitizeUrl(value)
}

function sanitizeObject(source: object, depth: number): object {
  const sanitized: { [key: string]: unknown } = {}
  for (const [key, value] of Object.entries(source)) {
    if (FORBIDDEN_KEYS.has(key)) continue
    if (typeof value === 'string' && LINK_FIELDS.has(key)) sanitized[key] = sanitizeLinkField(value)
    else if (typeof value === 'string' && VERBATIM_FIELDS.has(key)) sanitized[key] = removeHiddenCharacters(value)
    else sanitized[key] = sanitizeDeep(value, depth + 1)
  }
  return sanitized
}

/**
 * Every string of a structure cleaned (API responses, on the server before sending and in the browser on arrival).
 * Link fields must be internal paths, tokens or safe external URLs.
 */
export function sanitizeDeep<TValue>(value: TValue, depth = 0): TValue {
  if (depth > MAX_DEPTH) return value
  if (typeof value === 'string') return sanitizeText(value, { multiline: true }) as TValue
  if (Array.isArray(value)) return value.map(item => sanitizeDeep(item, depth + 1)) as TValue
  if (isPlainObject(value)) return sanitizeObject(value, depth) as TValue
  return value
}

/** Only data objects are walked: dates, buffers and streams are left as they are. */
function isPlainObject(value: unknown): value is object {
  if (!value || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
