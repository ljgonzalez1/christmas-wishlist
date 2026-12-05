import { PAGE_PATHS } from '#shared/constants/routes'
import { SESSION_ENDED_PATH } from '~/utils/access-rules'
import { canTrySessionRepair, isSessionHandoffNeeded, shareSessionWithPage } from '~/utils/session-handoff'
import { useSessionService } from './services'
import { useSession } from './session'
import { useSiteSettings } from './site-settings'

/**
 * The landing page asks the API once more after loading (16.4), in case the page's server could not see this
 * browser's session: a session still open (the API answers on another host, whose cookie this host never got) →
 * handed over to this host and the member's home is shown; a session that ended → the sign-in form, which says so.
 * A guest just stays on the landing page.
 */
export function useLandingSessionCheck(): void {
  const settings = useSiteSettings()
  const sessionService = useSessionService()
  const { refreshSession, isAdmin, homePath } = useSession()

  onMounted(async () => {
    const current = await sessionService.fetchSession().catch(() => null)
    if (current?.user) {
      // Once per tab every couple of minutes: a host that refuses the cookie must never loop reloads
      if (isSessionHandoffNeeded(settings.value.network) && canTrySessionRepair()) {
        const { token } = await sessionService.requestHandoff().catch(() => ({ token: null }))
        if (await shareSessionWithPage(token, settings.value.network)) {
          await navigateTo(PAGE_PATHS.home, { external: true, replace: true })
          return
        }
      }
      // Signed in for this page at least: the home page switches to the member's view (the admin goes to its panel)
      await refreshSession()
      if (isAdmin.value) await navigateTo(homePath.value, { replace: true })
      return
    }
    if (current?.ended) await navigateTo(SESSION_ENDED_PATH, { replace: true })
  })
}
