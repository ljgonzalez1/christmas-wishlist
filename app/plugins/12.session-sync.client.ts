import { translate } from '#shared/i18n/translate'
import { useConnectionState } from '~/composables/connectivity'
import { useLocaleState } from '~/composables/locale-state'
import { useSession } from '~/composables/session'
import { useToast } from '~/composables/toast'
import { APP_EVENTS } from '~/utils/app-events'
import { isMemberDevice } from '~/utils/member-marker'
import { buildSignInPath } from '~/utils/navigation-paths'
import { forgetTabOfSession, openSessionChannel, TAB_MESSAGES } from '~/utils/session-tabs'
import { clearPrivateCaches } from '~/utils/site-storage'

/**
 * 16.11.1: each device keeps its own session, in step with the server. A session ends on this page only when the
 * server itself says so — a request refused for lack of a session is checked once more first, and nothing is
 * decided offline, in maintenance or while the server fails. A page that becomes visible again asks (at most once a
 * minute), so a session closed from another device (the profile's buttons) is noticed. Signing out in one tab
 * signs out the other tabs of this browser (they share its cookie); other devices are not touched.
 */
const VISIBLE_CHECK_INTERVAL_MS = 60_000

export default defineNuxtPlugin(() => {
  const { session, refreshSession, leaveSession, homePath } = useSession()
  const connection = useConnectionState()
  const locale = useLocaleState()
  const toast = useToast()
  let isChecking = false
  let lastVisibleCheckAt = Date.now()

  /** The server said this session is over: the sign-in page, back to this page afterwards. */
  async function endLostSession(): Promise<void> {
    forgetTabOfSession()
    await clearPrivateCaches()
    toast.showInfo(translate(locale.value, 'auth.sessionExpired'))
    await navigateTo(buildSignInPath(`${window.location.pathname}${window.location.search}`), { replace: true })
  }

  async function checkSession(): Promise<void> {
    if (isChecking || !session.value.user || connection.value !== 'online') return
    isChecking = true
    try {
      if (await refreshSession()) await endLostSession()
    }
    finally {
      isChecking = false
    }
  }

  /**
   * A page shown without a session on a browser that keeps one (a saved signed-out copy opened offline): back online,
   * the session is asked for and, when it is there, the member's home is shown.
   */
  async function restoreSession(): Promise<void> {
    if (session.value.user || !isMemberDevice() || connection.value !== 'online') return
    await refreshSession()
    if (session.value.user) await navigateTo(homePath.value, { replace: true })
  }

  window.addEventListener(APP_EVENTS.sessionRejected, () => void checkSession())
  // Back online or after maintenance: in step again (a session closed meanwhile from another device is noticed)
  window.addEventListener(APP_EVENTS.connectionBack, () => void (session.value.user ? checkSession() : restoreSession()))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastVisibleCheckAt < VISIBLE_CHECK_INTERVAL_MS) return
    lastVisibleCheckAt = Date.now()
    void checkSession()
  })
  openSessionChannel()?.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.data === TAB_MESSAGES.signedOut && session.value.user) void leaveSession('signedOut', true)
  })
})
