import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import { DEFAULT_DISPLAY_PREFERENCES, DISPLAY_PREFERENCES_COOKIE, type DisplayPreferences } from '#shared/domain/display-preferences'

const ONE_YEAR_SECONDS = TUNING.appComposablesDisplayPreferences.ONE_YEAR_SECONDS

/** Display and accessibility preferences of this device (cookie → account defaults → built-in defaults). */
export function useDisplayPreferences(): Ref<DisplayPreferences> {
  return useState<DisplayPreferences>('ln-display', () => ({ ...DEFAULT_DISPLAY_PREFERENCES }))
}

/** The cookie keeps the preferences readable by the server (and by the splash screen before Vue starts). */
export function useDisplayPreferencesCookie(): Ref<string | null | undefined> {
  return useCookie<string | null | undefined>(DISPLAY_PREFERENCES_COOKIE, {
    maxAge: ONE_YEAR_SECONDS, sameSite: 'lax', path: '/', decode: value => value, encode: value => value ?? '',
  })
}
