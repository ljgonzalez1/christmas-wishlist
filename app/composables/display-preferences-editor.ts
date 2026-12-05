import { TUNING } from '#shared/config/tuning'
import { DEFAULT_DISPLAY_PREFERENCES, type DisplayPreferences, encodeDisplayPreferences, normalizeDisplayPreferences } from '#shared/domain/display-preferences'
import { readFailureMessage } from '~/utils/failure-message'
import { useDisplayPreferences, useDisplayPreferencesCookie } from './display-preferences'
import { useI18n } from './i18n'
import { useProfileService } from './services'
import { useSessionState } from './session-state'
import { useToast } from './toast'

const ACCOUNT_SAVE_DELAY_MS = TUNING.appComposablesDisplayPreferencesEditor.ACCOUNT_SAVE_DELAY_MS

/**
 * Changes the display preferences at once (classes on <html>), keeps them in this device's cookie (so the next
 * server render already uses them) and, when chosen, saves them to the account as every device's default.
 */
export function useDisplayPreferencesEditor() {
  const preferences = useDisplayPreferences()
  const cookie = useDisplayPreferencesCookie()
  const session = useSessionState()
  const profileService = useProfileService()
  const toast = useToast()
  const { translate } = useI18n()
  const isSyncedToAccount = ref(true)
  const canSyncToAccount = computed(() => !!session.value.user && !session.value.impersonator)
  let saveTimer: ReturnType<typeof setTimeout> | undefined

  async function saveToAccount(): Promise<void> {
    try {
      await profileService.saveDisplayPreferences({ ...preferences.value })
      toast.showSuccess(translate('a11y.saved'))
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  function applyDisplayPreferences(changes: Partial<DisplayPreferences>): void {
    preferences.value = normalizeDisplayPreferences({ ...preferences.value, ...changes })
    cookie.value = encodeDisplayPreferences(preferences.value)
    clearTimeout(saveTimer)
    if (canSyncToAccount.value && isSyncedToAccount.value) saveTimer = setTimeout(() => void saveToAccount(), ACCOUNT_SAVE_DELAY_MS)
  }

  function resetDisplayPreferences(): void {
    applyDisplayPreferences({ ...DEFAULT_DISPLAY_PREFERENCES })
  }

  return { preferences, isSyncedToAccount, canSyncToAccount, applyDisplayPreferences, resetDisplayPreferences }
}
