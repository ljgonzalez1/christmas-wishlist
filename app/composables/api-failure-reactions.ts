import type { Ref } from 'vue'
import type { SessionInfo } from '#shared/contracts/account'
import type { PublicSettings } from '#shared/contracts/settings'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { ApiError } from '~/services/api/api-error'
import { APP_EVENTS } from '~/utils/app-events'
import { useSessionState } from './session-state'
import { useSiteSettings } from './site-settings'

interface FailureContext {
  session: Ref<SessionInfo>
  settings: Ref<PublicSettings>
}

const UNAUTHORIZED_STATUS = 401
const FORBIDDEN_STATUS = 403
const SERVICE_UNAVAILABLE_STATUS = 503
const SERVER_ERROR_STATUS = 500
const SESSION_REQUIRED_CODE = 'errors.loginRequired'

/**
 * A request was refused for lack of a session. 16.11.1: nothing is forgotten on that alone (a request that went to
 * another address, a race with a renewal…): the session is asked once more (plugins/12.session-sync) and only
 * the server's own "no session" ends it here.
 */
function confirmLostSession(context: FailureContext): void {
  if (context.session.value.user) window.dispatchEvent(new Event(APP_EVENTS.sessionRejected))
}

/** The admin asked for a new password: every page but the change form is closed until it is chosen. */
function enforcePasswordChange(context: FailureContext): void {
  const account = context.session.value.user
  if (!account || account.mustChangePassword) return
  context.session.value = { ...context.session.value, user: { ...account, mustChangePassword: true } }
  void navigateTo(PAGE_PATHS.newPassword, { replace: true })
}

/** Members keep browsing what is saved on their device (the connection monitor switches to read-only). */
function enterMaintenance(context: FailureContext, error: ApiError): void {
  const message = typeof error.details.maintenanceMessage === 'string' ? error.details.maintenanceMessage : null
  const until = typeof error.details.maintenanceUntil === 'string' ? error.details.maintenanceUntil : null
  const reason = error.details.maintenanceReason === 'backup' || error.details.maintenanceReason === 'restore' ? error.details.maintenanceReason : null
  context.settings.value = { ...context.settings.value, maintenance: true, maintenanceMessage: message, maintenanceUntil: until, maintenanceReason: reason }
  window.dispatchEvent(new Event(APP_EVENTS.maintenance))
}

/** A server-side failure: the admin's status banner refreshes, members get a short notice when it repeats. */
function announceUnstableSystem(): void {
  window.dispatchEvent(new Event(APP_EVENTS.unstableSystem))
}

/** Nothing reached the server: the connection monitor checks (and shows the red bar if it is really down). */
function announceNetworkFailure(error: ApiError): void {
  if (error.code !== 'errors.offline') window.dispatchEvent(new Event(APP_EVENTS.networkFailure))
}

/** How the app reacts to failures that concern more than the request itself (browser only). */
export function useApiFailureReactions(): (error: ApiError) => void {
  const context: FailureContext = {
    session: useSessionState(), settings: useSiteSettings(),
  }
  return (error) => {
    if (import.meta.server) return
    if (error.status === UNAUTHORIZED_STATUS && error.code === SESSION_REQUIRED_CODE) confirmLostSession(context)
    else if (error.status === FORBIDDEN_STATUS && error.hasDetail('mustChangePassword')) enforcePasswordChange(context)
    else if (error.status === SERVICE_UNAVAILABLE_STATUS && error.hasDetail('maintenance')) enterMaintenance(context, error)
    else if (error.isNetworkFailure()) announceNetworkFailure(error)
    else if (error.status >= SERVER_ERROR_STATUS) announceUnstableSystem()
  }
}
