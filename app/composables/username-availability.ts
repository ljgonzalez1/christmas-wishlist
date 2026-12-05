import type { Ref } from 'vue'
import { TUNING } from '#shared/config/tuning'
import type { UsernameAvailabilityStatus } from '#shared/contracts/account'
import { isReservedUsername, isValidUsername, sanitizeUsername } from '#shared/text/username'
import { useRegistrationService } from './services'
import { useSiteSettings } from './site-settings'

export type UsernameCheckState = UsernameAvailabilityStatus | 'idle' | 'checking' | 'unknown'

const DEBOUNCE_MS = TUNING.appComposablesUsernameAvailability.DEBOUNCE_MS

/** The site's paths come with the settings (the build's and the network's): the same list the server checks. */
function classifyLocally(username: string, reservedSegments: readonly string[]): UsernameCheckState | null {
  if (!username) return 'idle'
  if (!isValidUsername(username)) return 'invalid'
  return isReservedUsername(username, reservedSegments) ? 'reserved' : null
}

/**
 * Sign-up: 0.3 s after the last keystroke the typed username (only that one) is sent to the server. Answers that
 * arrive after the person kept typing are ignored, so the state always matches what is on screen.
 */
export function useUsernameAvailability(username: Ref<string>, registrationToken: Ref<string>) {
  const registrationService = useRegistrationService()
  const settings = useSiteSettings()
  const state = ref<UsernameCheckState>('idle')
  let pendingTimer: ReturnType<typeof setTimeout> | null = null
  let latestRequest = 0

  function cancelPendingCheck(): void {
    if (pendingTimer) clearTimeout(pendingTimer)
    pendingTimer = null
  }

  async function askServer(candidate: string, requestNumber: number): Promise<void> {
    try {
      const answer = await registrationService.checkUsernameAvailability({ registrationToken: registrationToken.value, username: candidate })
      if (requestNumber === latestRequest) state.value = answer.status
    }
    catch {
      if (requestNumber === latestRequest) state.value = 'unknown'
    }
  }

  function scheduleCheck(rawUsername: string): void {
    cancelPendingCheck()
    latestRequest += 1
    const candidate = sanitizeUsername(rawUsername)
    const localState = classifyLocally(candidate, settings.value.network.reservedSegments)
    if (localState) {
      state.value = localState
      return
    }
    state.value = 'checking'
    const requestNumber = latestRequest
    pendingTimer = setTimeout(() => void askServer(candidate, requestNumber), DEBOUNCE_MS)
  }

  watch(username, scheduleCheck)
  onBeforeUnmount(cancelPendingCheck)

  return { state }
}
