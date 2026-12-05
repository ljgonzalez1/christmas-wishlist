import { TUNING } from '#shared/config/tuning'
import type { OwnAccount, SignInResult } from '#shared/contracts/account'
import { buildMemberPath, PAGE_PATHS } from '#shared/constants/routes'
import { isInternalPath } from '#shared/text/url'

const MAX_REDIRECT_LENGTH = TUNING.appUtilsNavigationPaths.MAX_REDIRECT_LENGTH

/** Where a signed-in account lands: the admin's panel or the member's own list. */
export function getHomePath(account: Pick<OwnAccount, 'role' | 'publicId'>, isImpersonating: boolean): string {
  return account.role === 'admin' && !isImpersonating ? PAGE_PATHS.admin : buildMemberPath(account.publicId)
}

/**
 * Where signing in leads: the forced password change, else the page that was asked for, else the person's profile
 * the first time (so they fill it in), else home.
 */
export function chooseLandingPath(result: Pick<SignInResult, 'user' | 'mustChangePassword' | 'isFirstSignIn'>, next: unknown): string {
  if (result.mustChangePassword && result.user.role !== 'admin') return PAGE_PATHS.newPassword
  const profilePath = result.user.role === 'admin' ? PAGE_PATHS.adminProfile : PAGE_PATHS.settings
  return sanitizeRedirect(next, result.isFirstSignIn ? profilePath : getHomePath(result.user, false))
}

/** Only internal paths are followed after signing in (prevents open redirects). */
export function sanitizeRedirect(target: unknown, fallback: string): string {
  if (typeof target !== 'string' || target.length > MAX_REDIRECT_LENGTH) return fallback
  return isInternalPath(target) ? target : fallback
}

/** "/auth?next=/me" for a page that needs a session. */
export function buildSignInPath(next: string | null): string {
  return next ? `${PAGE_PATHS.signIn}?next=${encodeURIComponent(next)}` : PAGE_PATHS.signIn
}
