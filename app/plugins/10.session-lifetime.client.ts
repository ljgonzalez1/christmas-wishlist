import { useConnectionState } from '~/composables/connectivity'
import { useSessionService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { useSiteSettings } from '~/composables/site-settings'
import { listApiBases } from '~/utils/api-bases'
import { forgetMemberDevice, markMemberDevice } from '~/utils/member-marker'
import { askForOtherTabs, isTabOfSession, markTabOfSession, openSessionChannel, TAB_MESSAGES } from '~/utils/session-tabs'

/**
 * "Keep me signed in" off: the session lives only while a page of the site is open (with it on, nothing here runs and
 * the cookie simply persists). The last page to close tells the server, which ends the session unless a page answers
 * within a minute (a reload does, and so does any other tab, which pings when it hears a tab closing). Open pages
 * ping every few minutes, so a session that nobody keeps alive ends on its own (a browser that was killed). A tab
 * that opens with the cookie still valid but is not one of the session's pages, while no other page is open (the
 * browser restored it), signs out at once.
 *
 * 16.11.1: never by mistake — a page answers at once after loading (a reload answered from this device's copy, or
 * during maintenance, also cancels the closing its unload announced), the answers are writes that reach the server
 * in maintenance too (reads are then answered by the device), a page offline does not announce its closing (it
 * could not take it back) and answers again as soon as the connection is back; pages left alone end after the
 * session's own length (12 h), not after 30 minutes.
 */
const HEARTBEAT_MS = 4 * 60_000
const ANSWER_WAIT_MS = 500
/** Another tab heard one closing: it answers after the closing page's message (they may arrive in any order) */
const ANSWER_DELAYS_MS = [2500, 15_000]

export default defineNuxtPlugin((nuxtApp) => {
  const { session, leaveSession } = useSession()
  const sessionService = useSessionService()
  const settings = useSiteSettings()
  const connection = useConnectionState()
  const isShortSession = (): boolean => session.value.user !== null && !session.value.remember

  function keepSessionAlive(): void {
    if (isShortSession()) void sessionService.keepAlive().catch(() => undefined)
  }

  function sendClosing(): void {
    const [base] = listApiBases(settings.value.network, { host: window.location.host, origin: window.location.origin })
    if (!base || typeof navigator.sendBeacon !== 'function') return
    navigator.sendBeacon(`${base}/auth/closing`)
  }

  async function checkRestoredTab(channel: BroadcastChannel | null): Promise<boolean> {
    if (!isShortSession() || isTabOfSession()) return true
    if (await askForOtherTabs(channel, ANSWER_WAIT_MS)) return true
    await sessionService.signOut().catch(() => undefined)
    await leaveSession('pageClosed')
    return false
  }

  nuxtApp.hook('app:mounted', async () => {
    const channel = openSessionChannel()
    channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (!isShortSession()) return
      if (event.data === TAB_MESSAGES.anyone && isTabOfSession()) channel.postMessage(TAB_MESSAGES.here)
      if (event.data === TAB_MESSAGES.closing) for (const delay of ANSWER_DELAYS_MS) window.setTimeout(keepSessionAlive, delay)
    })
    // This browser keeps a remembered session (16.4): the home page then knows a member whose session ended
    watch(() => [session.value.user?.id ?? null, session.value.remember, session.value.impersonator !== null] as const, ([userId, isRemembered, isImpersonating]) => {
      if (!userId || isImpersonating) return
      if (isRemembered) markMemberDevice()
      else forgetMemberDevice()
    }, { immediate: true })
    if (!(await checkRestoredTab(channel))) return
    // Any session of this tab marks it (also a remembered one: an impersonation started here is not remembered)
    if (session.value.user) markTabOfSession()
    // This page is open (a reload may have come from the device's copy, which the server never saw)
    keepSessionAlive()
    window.addEventListener('online', keepSessionAlive)
    watch(() => session.value.user?.id, (userId) => {
      if (userId) markTabOfSession()
    })
    window.addEventListener('pagehide', (event) => {
      // A page kept in the back/forward cache (another app, a tab switch on a phone, "back") is not closing: it may
      // come back at any moment. Only a page really unloaded says goodbye; one evicted later ends by inactivity.
      if (event.persisted || !isShortSession()) return
      channel?.postMessage(TAB_MESSAGES.closing)
      // Offline the goodbye could not be taken back by the reload: the page simply stops answering
      if (connection.value !== 'offline') sendClosing()
    })
    // Back from the back/forward cache: the page is open again
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) keepSessionAlive()
    })
    window.setInterval(keepSessionAlive, HEARTBEAT_MS)
  })
})
