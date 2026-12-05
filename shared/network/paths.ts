/**
 * Paths: normalising base paths ("/v17", "/cdn") and the template of each member's own pages ("/me/${USERNAME}/").
 * No path of the API or the files is fixed here: they are chosen in .env and the setup (shared/network/endpoints),
 * and the paths the site itself uses come from the build (listed when it is built, see nuxt.config).
 */
export const DEFAULT_USER_PATH_TEMPLATE = '/me/${USERNAME}/'

/** Values a user path template may use; each one must belong to the signed-in member. */
export const USER_PATH_VARIABLES = ['USERNAME', 'UUID', 'PUBLIC_ID', 'LANGUAGE'] as const
export type UserPathVariable = typeof USER_PATH_VARIABLES[number]
export type UserPathValues = Record<UserPathVariable, string>

const PATH_SEGMENT = /^[a-z0-9._~-]{1,40}$/
const TEMPLATE_VARIABLE = /^\$\{([A-Z_]+)\}$/
const MAX_SEGMENTS = 6

/** "/api/" → "/api", "api" → "/api", "/" stays. Null when a segment has characters a URL would need to escape. */
export function normalizeBasePath(path: string): string | null {
  const segments = path.trim().split('/').filter(Boolean)
  if (segments.length > MAX_SEGMENTS || !segments.every(segment => PATH_SEGMENT.test(segment))) return null
  return `/${segments.join('/')}`
}

/** Whether a request path is inside a base path ("/api" holds "/api" and "/api/v1/…"; "/" holds everything). */
export function isPathInside(path: string, basePath: string): boolean {
  if (basePath === '/') return true
  return path === basePath || path.startsWith(`${basePath}/`)
}

/** "/api" + "/v1/gifts" → "/api/v1/gifts"; "/" + "/v1/gifts" → "/v1/gifts". */
export function joinPaths(basePath: string, path: string): string {
  return basePath === '/' ? path : `${basePath}${path}`
}

export interface TemplateProblem {
  segment: string
  reason: 'invalid' | 'unknownVariable' | 'repeated' | 'tooLong'
}

function listTemplateSegments(template: string): string[] {
  return template.trim().split('/').filter(Boolean)
}

/** The first thing wrong with a user path template, or null. "/" (no prefix) is valid. (Clashes with the site's
 *  own paths are checked with the build's list, in shared/network/endpoints.) */
export function findTemplateProblem(template: string): TemplateProblem | null {
  const segments = listTemplateSegments(template)
  if (segments.length > MAX_SEGMENTS) return { segment: template, reason: 'tooLong' }
  const seen = new Set<string>()
  for (const segment of segments) {
    const variable = TEMPLATE_VARIABLE.exec(segment)?.[1]
    if (variable && !(USER_PATH_VARIABLES as readonly string[]).includes(variable)) return { segment, reason: 'unknownVariable' }
    if (variable && seen.has(variable)) return { segment, reason: 'repeated' }
    if (!variable && !PATH_SEGMENT.test(segment)) return { segment, reason: 'invalid' }
    if (variable) seen.add(variable)
  }
  return null
}

/** "me/${USERNAME}" → "/me/${USERNAME}/" (always with both slashes; "/" when empty). */
export function normalizeTemplate(template: string): string {
  const segments = listTemplateSegments(template)
  return segments.length ? `/${segments.join('/')}/` : '/'
}

/** The prefix of one member's pages: "/me/${USERNAME}/" → "/me/ana". Values are URL-encoded. */
export function fillUserPrefix(template: string, values: UserPathValues): string {
  const segments = listTemplateSegments(template).map((segment) => {
    const variable = TEMPLATE_VARIABLE.exec(segment)?.[1] as UserPathVariable | undefined
    return variable ? encodeURIComponent(values[variable]) : segment
  })
  return segments.length ? `/${segments.join('/')}` : ''
}

/**
 * Reads the values a path prefix carries ("/me/ana/settings" with "/me/${USERNAME}/" → { USERNAME: "ana" } and the
 * rest "/settings"). Null when the path does not start with the template's shape.
 */
export function matchUserPrefix(template: string, path: string): { values: Partial<UserPathValues>, rest: string } | null {
  const templateSegments = listTemplateSegments(template)
  const pathSegments = path.split('/').filter(Boolean)
  if (pathSegments.length < templateSegments.length) return null
  const values: Partial<UserPathValues> = {}
  for (const [index, segment] of templateSegments.entries()) {
    const actual = pathSegments[index] ?? ''
    const variable = TEMPLATE_VARIABLE.exec(segment)?.[1] as UserPathVariable | undefined
    if (variable) values[variable] = decodeURIComponent(actual)
    else if (segment !== actual) return null
  }
  return { values, rest: `/${pathSegments.slice(templateSegments.length).join('/')}` }
}
