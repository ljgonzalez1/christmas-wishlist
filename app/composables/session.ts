import type { SignInResult } from '#shared/contracts/account'
import { PAGE_PATHS } from '#shared/constants/routes'
import { isApiError } from '~/services/api/api-error'
import { forgetMemberDevice } from '~/utils/member-marker'
import { getHomePath } from '~/utils/navigation-paths'
import { forgetPushSubscription } from '~/utils/pwa/push-support'
import { clearPrivateCaches } from '~/utils/site-storage'
import { announceSignOutToTabs, forgetTabOfSession, markTabOfSession } from '~/utils/session-tabs'
import { usePushService, useSessionService } from './services'
import { SIGNED_OUT_SESSION, useSessionState } from './session-state'

/** Notices the sign-in page shows after the session was closed on purpose. */
export const SIGN_OUT_NOTICES = ['signedOut', 'credentialsChanged', 'accountDeleted', 'pageClosed'] as const
export type SignOutNotice = typeof SIGN_OUT_NOTICES[number]

export function isSignOutNotice(value: unknown): value is SignOutNotice {
  return typeof value === 'string' && (SIGN_OUT_NOTICES as readonly string[]).includes(value)
}

const UNAUTHORIZED_STATUS = 401

/** The signed-in account, what it may do, and the commands that change the session. */
export function useSession() {
  const session = useSessionState()
  const sessionService = useSessionService()
  const pushService = usePushService()
  const account = computed(() => session.value.user)
  const impersonator = computed(() => session.value.impersonator)
  const isImpersonating = computed(() => impersonator.value !== null)
  const isAdmin = computed(() => account.value?.role === 'admin' && !isImpersonating.value)
  const isMember = computed(() => account.value?.role === 'user')
  const homePath = computed(() => (account.value ? getHomePath(account.value, isImpersonating.value) : PAGE_PATHS.home))

  /**
   * Asks the server again (another tab or device may have signed in or out). 16.11.1: only the server's own answer
   * ("this session", "no session" or a 401) changes it; offline, in maintenance, rate-limited or with the server
   * failing the current state is kept. Returns whether a session this page had has ended.
   */
  async function refreshSession(): Promise<boolean> {
    const hadUser = session.value.user !== null
    try {
      session.value = await sessionService.fetchSession()
    }
    catch (error) {
      if (isApiError(error) && !error.isNetworkFailure() && error.status === UNAUTHORIZED_STATUS) session.value = { ...SIGNED_OUT_SESSION }
    }
    return hadUser && session.value.user === null
  }

  /** A successful sign-in replaces the whole session at once (no second round trip needed). */
  function applySignIn(result: SignInResult): void {
    session.value = { user: result.user, impersonator: null, remember: result.remember }
    // This tab opened the session: it is one of its pages (a session without "keep me signed in" lives with them)
    markTabOfSession()
  }

  /**
   * Forgets the session in this browser and reloads on the sign-in page, which wipes every in-memory state of
   * the previous account. Used after signing out and whenever the server closed every session. 16.11.1: the other
   * tabs of this browser follow (they share the cookie); other devices keep their own sessions.
   */
  async function leaveSession(notice: SignOutNotice, isFromOtherTab = false): Promise<void> {
    session.value = { ...SIGNED_OUT_SESSION }
    forgetTabOfSession()
    if (!isFromOtherTab) announceSignOutToTabs()
    // Signed out on purpose or the account is gone: the home page shows the landing again, not the sign-in form
    if (notice === 'signedOut' || notice === 'accountDeleted') forgetMemberDevice()
    await clearPrivateCaches()
    await navigateTo(`${PAGE_PATHS.signIn}?notice=${notice}`, { external: true, replace: true })
  }

  async function signOut(): Promise<void> {
    await forgetPushSubscription(endpoint => pushService.removeSubscription(endpoint)).catch(() => undefined)
    try {
      await sessionService.signOut()
    }
    catch {
      // The cookie is cleared by the reload anyway when the server is unreachable; sign out locally
    }
    await leaveSession('signedOut')
  }

  /** 16.11.1: signs out on every device, this one included (throws when the server could not do it). */
  async function signOutEverywhere(): Promise<void> {
    await forgetPushSubscription(endpoint => pushService.removeSubscription(endpoint)).catch(() => undefined)
    await sessionService.signOutEverywhere()
    await leaveSession('signedOut')
  }

  return { session, account, impersonator, isImpersonating, isAdmin, isMember, homePath, refreshSession, applySignIn, leaveSession, signOut, signOutEverywhere }
}
