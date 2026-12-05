import { TUNING } from '#shared/config/tuning'
import type { H3Event } from 'h3'
import { ForbiddenError, ServiceUnavailableError, UnauthorizedError } from '#server/core/errors/app-errors'
import { getSiteSettings } from '../settings/site-settings-service'
import type { AuthContext } from './auth-context'
import { findAuthentication } from './authentication'

const MAINTENANCE_RETRY_SECONDS = TUNING.serverModulesAuthAccessGuards.MAINTENANCE_RETRY_SECONDS

export interface AccessOptions {
  /** Routes that stay reachable while the account must choose a new password (change it, sign out). */
  allowPendingPasswordChange?: boolean
}

/** The admin (on its own session) and impersonation sessions keep working during maintenance. */
export function isMaintenanceExempt(auth: AuthContext | null): boolean {
  return auth !== null && (auth.account.role === 'admin' || auth.impersonator !== null)
}

/** @throws ServiceUnavailableError while the site is under maintenance (except for exempt sessions). */
export async function assertSiteOpen(auth: AuthContext | null): Promise<void> {
  const settings = await getSiteSettings()
  if (!settings.maintenance || isMaintenanceExempt(auth)) return
  throw new ServiceUnavailableError('errors.maintenance', {
    maintenance: true, maintenanceMessage: settings.maintenanceMessage, maintenanceUntil: settings.maintenanceUntil, retryAfter: MAINTENANCE_RETRY_SECONDS,
  })
}

/** @throws UnauthorizedError without a session; ForbiddenError while a password change is pending. */
export async function requireAuthentication(event: H3Event, options: AccessOptions = {}): Promise<AuthContext> {
  const auth = await findAuthentication(event)
  if (!auth) throw new UnauthorizedError()
  if (auth.account.mustChangePassword && !options.allowPendingPasswordChange && !auth.impersonator) {
    throw new ForbiddenError('errors.mustChangePassword', { mustChangePassword: true })
  }
  return auth
}

/**
 * A family member (or the admin impersonating one). The admin on its own session never takes part: it does not
 * see lists, reserve or share gifts.
 */
export async function requireMember(event: H3Event, options: AccessOptions = {}): Promise<AuthContext> {
  const auth = await requireAuthentication(event, options)
  if (auth.account.role !== 'user') throw new ForbiddenError('errors.membersOnly')
  await assertSiteOpen(auth)
  return auth
}

export async function requireAdmin(event: H3Event): Promise<AuthContext> {
  const auth = await requireAuthentication(event, { allowPendingPasswordChange: true })
  if (auth.account.role !== 'admin' || auth.impersonator) throw new ForbiddenError('errors.adminOnly')
  return auth
}

/** Sensitive actions the admin cannot perform while impersonating someone. */
export function assertNotImpersonating(auth: AuthContext): void {
  if (auth.impersonator) throw new ForbiddenError('errors.impersonating')
}
