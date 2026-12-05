import type { SignInResult } from '#shared/contracts/account'
import { chooseLandingPath } from '~/utils/navigation-paths'
import { shareSessionWithPage } from '~/utils/session-handoff'
import { useSession } from './session'
import { useSiteSettings } from './site-settings'

/** Set after a first sign-in: the profile page greets the person and asks them to fill it in. */
export function useFirstSignInWelcome(): Ref<boolean> {
  return useState<boolean>('ln-first-sign-in', () => false)
}

/** What signing in does next: apply the session at once and open the right page. */
export function useSignInLanding() {
  const { applySignIn } = useSession()
  const settings = useSiteSettings()
  const route = useRoute()
  const isWelcomeShown = useFirstSignInWelcome()

  async function enterAfterSignIn(result: SignInResult): Promise<void> {
    applySignIn(result)
    await shareSessionWithPage(result.handoff, settings.value.network)
    isWelcomeShown.value = result.isFirstSignIn
    await navigateTo(chooseLandingPath(result, route.query.next))
  }

  return { enterAfterSignIn }
}
