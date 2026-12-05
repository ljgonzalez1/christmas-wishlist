import type { OwnAccount } from '#shared/contracts/account'
import { PAGE_PATHS } from '#shared/constants/routes'
import { buildSignInPath, getHomePath } from './navigation-paths'

export type DenialReason = 'guest' | 'role'

export type AccessDecision
  = | { kind: 'allow' }
    | { kind: 'redirect', path: string }
    | { kind: 'deny', reason: DenialReason, next: string | null }

export interface AccessRequest {
  /** Without trailing slash ("/" for the home page) */
  path: string
  fullPath: string
  account: Pick<OwnAccount, 'role' | 'publicId' | 'mustChangePassword'> | null
  isImpersonating: boolean
  isMaintenance: boolean
  /** The first-run setup is not done: every page leads to it */
  isSetupPending: boolean
  /** This browser had a remembered session that no longer works (utils/member-marker.ts) */
  hadSession?: boolean
}

/** Pages opened from e-mailed links (with a token): reachable with or without a session. */
const LINK_PAGES: readonly string[] = [PAGE_PATHS.resetPassword, PAGE_PATHS.confirmPasswordChange, PAGE_PATHS.confirmEmailChange, PAGE_PATHS.about]
/** Pages that only make sense without a session. */
export const GUEST_PAGES: readonly string[] = [PAGE_PATHS.signIn, PAGE_PATHS.createAccount, PAGE_PATHS.forgotPassword]
const PUBLIC_PATTERNS = [/^\/$/, /^\/auth(\/|$)/, /^\/split\//, /^\/maintenance$/]

const ALLOW: AccessDecision = { kind: 'allow' }

function isPublicPage(path: string): boolean {
  return PUBLIC_PATTERNS.some(pattern => pattern.test(path))
}

function isAdminPage(path: string): boolean {
  return path === PAGE_PATHS.admin || path.startsWith(`${PAGE_PATHS.admin}/`)
}

function redirectUnless(path: string, target: string): AccessDecision {
  return path === target ? ALLOW : { kind: 'redirect', path: target }
}

/** The maintenance page, remembering the page that was asked (only a path of this site) */
export function buildMaintenancePath(fullPath: string): string {
  return isSitePath(fullPath) && fullPath !== PAGE_PATHS.home ? `${PAGE_PATHS.maintenance}?next=${encodeURIComponent(fullPath)}` : PAGE_PATHS.maintenance
}

/** A path of this site ("/x…"), never another site ("//host", "/\\host") */
export function isSitePath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') && value.length <= 2000
}

/** Where the home page sends a browser whose remembered session ended: the sign-in form, which says so (16.4) */
export const SESSION_ENDED_PATH = `${PAGE_PATHS.signIn}?session=ended`

function decideGuestAccess(request: AccessRequest): AccessDecision {
  if (request.path === PAGE_PATHS.maintenance && !request.isMaintenance) return { kind: 'redirect', path: PAGE_PATHS.home }
  // A member whose session ended (not a guest): straight to signing in, then to their own page
  if (request.path === PAGE_PATHS.home && request.hadSession) return { kind: 'redirect', path: SESSION_ENDED_PATH }
  if (request.path === PAGE_PATHS.newPassword) return { kind: 'redirect', path: PAGE_PATHS.signIn }
  if (isPublicPage(request.path)) return ALLOW
  // The admin's e-mails link to panel pages: straight to the sign-in form, then back there
  if (isAdminPage(request.path)) return { kind: 'redirect', path: buildSignInPath(request.fullPath) }
  return { kind: 'deny', reason: 'guest', next: request.fullPath }
}

function decideAdminAccess(request: AccessRequest): AccessDecision {
  if (isAdminPage(request.path)) return ALLOW
  if (isPublicPage(request.path)) return { kind: 'redirect', path: PAGE_PATHS.admin }
  return { kind: 'deny', reason: 'role', next: null }
}

/** A member, or the admin acting as one: the admin's pages are closed; pending duties come first. */
function decideMemberAccess(request: AccessRequest, account: NonNullable<AccessRequest['account']>): AccessDecision {
  if (isAdminPage(request.path)) return { kind: 'deny', reason: 'role', next: null }
  const homePath = getHomePath(account, request.isImpersonating)
  if (GUEST_PAGES.includes(request.path)) return { kind: 'redirect', path: homePath }
  if (account.mustChangePassword && !request.isImpersonating) return redirectUnless(request.path, PAGE_PATHS.newPassword)
  if (request.path === PAGE_PATHS.newPassword) return { kind: 'redirect', path: homePath }
  // 16.13.0: the page asked goes along (the maintenance page then opens its saved copy, if this device has one)
  if (request.isMaintenance && !request.isImpersonating) return request.path === PAGE_PATHS.maintenance ? ALLOW : { kind: 'redirect', path: buildMaintenancePath(request.fullPath) }
  if (request.path === PAGE_PATHS.maintenance) return { kind: 'redirect', path: homePath }
  return ALLOW
}

/** Page access (the API does the real authorisation; this only sends people to the right place). */
export function decideAccess(request: AccessRequest): AccessDecision {
  if (request.isSetupPending) return redirectUnless(request.path, PAGE_PATHS.setup)
  if (request.path === PAGE_PATHS.setup) return { kind: 'redirect', path: PAGE_PATHS.home }
  if (LINK_PAGES.includes(request.path)) return ALLOW
  if (!request.account) return decideGuestAccess(request)
  if (request.account.role === 'admin' && !request.isImpersonating) return decideAdminAccess(request)
  return decideMemberAccess(request, request.account)
}
