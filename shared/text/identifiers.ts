/** Formats of the random identifiers that travel in paths, links and headers. */

/** A member's public handle (random, immutable): what URLs show instead of the private username. */
export const PUBLIC_ID_PATTERN = /^[0-9a-f]{12}$/
export const IMAGE_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/
export const JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
export const CLIENT_INSTANCE_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

export function isPublicId(value: unknown): value is string {
  return typeof value === 'string' && PUBLIC_ID_PATTERN.test(value)
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function isImageId(value: unknown): value is string {
  return typeof value === 'string' && IMAGE_ID_PATTERN.test(value)
}
