import { PAGE_PATHS } from '#shared/constants/routes'
import { useConnectionState } from '~/composables/connectivity'
import { useOwnPaths } from '~/composables/own-paths'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'
import { decideAccess, GUEST_PAGES, type AccessDecision } from '~/utils/access-rules'
import { MEMBER_MARKER_COOKIE, SESSION_COOKIE_NAME } from '~/utils/member-marker'
import { decideOwnPath, readOwnPage } from '~/utils/own-paths'

function normalizePath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

/**
 * In the browser only a fatal error shows the full error page. On the server every error does already, and a fatal
 * one is also printed as a "[request error]" with its stack: an unknown address (often a bot's scan) is no failure.
 */
const SHOWS_FULL_ERROR_PAGE = import.meta.client

function applyDecision(decision: AccessDecision) {
  if (decision.kind === 'allow') return
  if (decision.kind === 'redirect') return navigateTo(decision.path, { replace: true })
  return abortNavigation(createError({
    statusCode: 401, statusMessage: 'Unauthorized', fatal: SHOWS_FULL_ERROR_PAGE, data: { reason: decision.reason, next: decision.next },
  }))
}

/**
 * Route guard (server and client). Before showing a sign-in form or the home page on client navigation the session
 * is asked again: another tab may have signed in, or the page may be older than the cookie. A member's own pages are
 * judged by their plain address and then shown at the member's own one (user path template). The home page without
 * a working session (16.4): a browser that had a remembered one (its marker, or a session cookie the server no longer
 * accepts) goes to the sign-in form; a guest sees the landing page; a valid session shows the member's home.
 */
/**
 * A guest page or the home page opened in the browser after the first load, with no account known: the session may
 * live in another tab or in a cookie the page has not read yet, so it is asked for before deciding (16.13.1: named).
 */
function shouldRecoverSession(visit: { path: string, isHydrating: boolean, isSetupPending: boolean, isSignedIn: boolean }): boolean {
  const isGuestOrHome = GUEST_PAGES.includes(visit.path) || visit.path === PAGE_PATHS.home
  return import.meta.client && !visit.isHydrating && !visit.isSetupPending && !visit.isSignedIn && isGuestOrHome
}

export default defineNuxtRouteMiddleware(async (to) => {
  const nuxtApp = useNuxtApp()
  const { account, isImpersonating, refreshSession } = useSession()
  const settings = useSiteSettings()
  const connection = useConnectionState()
  const { owner } = useOwnPaths()
  // Read as plain text (the default decoding would turn "1" into a number)
  const memberMarker = useCookie<string | null>(MEMBER_MARKER_COOKIE, { decode: value => value ?? null })
  // Readable on the server only (httpOnly): there, a session cookie without a session is one that ended
  const sessionCookie = import.meta.server ? useCookie<string | null>(SESSION_COOKIE_NAME, { decode: value => value ?? null }) : null
  const path = normalizePath(to.path)

  if (shouldRecoverSession({ path, isHydrating: !!nuxtApp.isHydrating, isSetupPending: settings.value.setupPending, isSignedIn: !!account.value })) await refreshSession()

  const ownPath = decideOwnPath({ path, ownPage: readOwnPage(to.meta.ownPage), template: settings.value.network.userPathTemplate, owner: owner.value })
  if (ownPath.kind === 'missing' && !settings.value.setupPending) {
    return abortNavigation(createError({ statusCode: 404, statusMessage: 'Not Found', fatal: SHOWS_FULL_ERROR_PAGE }))
  }
  const access = decideAccess({
    path: ownPath.kind === 'keep' ? ownPath.accessPath : path,
    fullPath: to.fullPath,
    account: account.value,
    isImpersonating: isImpersonating.value,
    // Browsing the saved copies during maintenance (the monitor opens them): no detour to the maintenance page
    isMaintenance: settings.value.maintenance && (import.meta.server || connection.value !== 'maintenance' || path === PAGE_PATHS.maintenance),
    isSetupPending: settings.value.setupPending,
    hadSession: !account.value && (memberMarker.value === '1' || !!sessionCookie?.value),
  })
  if (access.kind !== 'allow' || ownPath.kind !== 'redirect') return applyDecision(access)
  return navigateTo({ path: ownPath.path, query: to.query, hash: to.hash }, { replace: true })
})
