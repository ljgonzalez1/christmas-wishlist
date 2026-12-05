import { normalizeEndpointEntry } from './endpoints'
import { ANY_ORIGIN, normalizeHostEntry, normalizeOriginEntry, parseOriginEntry } from './origins'
import { normalizeBasePath } from './paths'

/**
 * The network settings saved by release 16 → this release's shape, keeping every address working as before.
 *
 * 16 kept hosts and ONE path per surface: the API at `apiPath` (its routes under "<apiPath>/v1/…") on each host of
 * `apiOrigins` ("*": every host), also at "/v1/…" on a host that served only the API, and at "<path>/v1/…" for a
 * host written with its own path; the photos at `cdnPath` on each host of `cdnOrigins`. This release keeps the
 * same public addresses as entries: "https://api.x/api/v1" or, for "*", the path alone "/api/v1" (every page host).
 * A host of the API or of the photos that served no pages also answered at its root: it keeps that entry too.
 * Pure function: the server saves the result once (and keeps 16's value as "network_v16").
 */
export interface LegacyNetworkSettings {
  frontendOrigins?: unknown
  apiOrigins?: unknown
  apiPath?: unknown
  cdnOrigins?: unknown
  cdnPath?: unknown
  [key: string]: unknown
}

const API_VERSION_PATH = '/v1'

function readList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

function readPath(value: unknown, fallback: string): string {
  return (typeof value === 'string' ? normalizeBasePath(value) : null) ?? fallback
}

function joinPath(base: string, path: string): string {
  return base === '/' ? path : `${base}${path}`
}

/** Whether the stored value is 16's (one API path and one photo path instead of entries). */
export function isLegacyNetwork(value: unknown): value is LegacyNetworkSettings {
  return typeof value === 'object' && value !== null && 'apiPath' in value && !('apiEntries' in value)
}

function isPageHost(origin: string, frontendOrigins: readonly string[]): boolean {
  return frontendOrigins.includes(ANY_ORIGIN) || frontendOrigins.includes(origin)
}

/** One surface's entries: "*" → the path alone; a host → host + path; a host written with a path → that path. */
function convertSurface(origins: readonly string[], basePath: string, frontendOrigins: readonly string[], suffix: string): string[] {
  const entries: string[] = []
  for (const written of origins) {
    const origin = normalizeOriginEntry(written)
    if (!origin) continue
    if (origin === ANY_ORIGIN) {
      entries.push(joinPath(basePath, suffix) || '/')
      continue
    }
    const parsed = parseOriginEntry(origin)
    if (!parsed) continue
    if (parsed.path) {
      entries.push(`${origin}${suffix}`)
      continue
    }
    entries.push(`${origin}${basePath === '/' ? '' : basePath}${suffix}`)
    // 16 also answered at the root of a host that served no pages ("https://api.x/v1/…", "https://cdn.x/<file>")
    if (basePath !== '/' && !isPageHost(origin, frontendOrigins)) entries.push(`${origin}${suffix}`)
  }
  if (!entries.length) entries.push(joinPath(basePath, suffix) || '/')
  const normalized = entries.map(normalizeEndpointEntry).filter((entry): entry is string => entry !== null)
  return [...new Set(normalized)]
}

export function convertLegacyNetwork(legacy: LegacyNetworkSettings): Record<string, unknown> {
  const { apiOrigins, apiPath, cdnOrigins, cdnPath, frontendOrigins: writtenFrontend, ...rest } = legacy
  const frontendOrigins = [...new Set(readList(writtenFrontend).map(normalizeHostEntry).filter((entry): entry is string => entry !== null))]
  return {
    ...rest,
    frontendOrigins: frontendOrigins.length ? frontendOrigins : [ANY_ORIGIN],
    apiEntries: convertSurface(readList(apiOrigins), readPath(apiPath, '/api'), frontendOrigins, API_VERSION_PATH),
    cdnEntries: convertSurface(readList(cdnOrigins), readPath(cdnPath, '/cdn'), frontendOrigins, ''),
  }
}
