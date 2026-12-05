/**
 * The key of one write (16.10.3): the browser sends it with every POST, PUT, PATCH and DELETE, the same for every
 * address it tries and for a retry of the same form, so the server applies the write once (server/core/http/
 * request-replay.ts). A random UUID: it says nothing about the person or the request.
 */
export const REQUEST_KEY_HEADER = 'x-ln-request-key'

const REQUEST_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function isRequestKey(value: unknown): value is string {
  return typeof value === 'string' && REQUEST_KEY_PATTERN.test(value)
}

/** A new random key (also on plain-HTTP addresses, where crypto.randomUUID does not exist). */
export function createRequestKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0F) | 0x40
  bytes[8] = (bytes[8]! & 0x3F) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
