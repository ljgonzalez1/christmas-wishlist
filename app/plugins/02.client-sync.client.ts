import { TUNING } from '#shared/config/tuning'
import { negotiateLocale } from '#shared/i18n/locale-negotiation'
import { isTimeZone } from '#shared/i18n/time-zone'
import { useNow } from '~/composables/clock'
import { useLocaleChosen, useLocaleState, useTimeZone, useTimeZoneCookie } from '~/composables/locale-state'
import { useSiteSettings } from '~/composables/site-settings'

const CLOCK_TICK_MS = TUNING.appPlugins02ClientSyncClient.CLOCK_TICK_MS

function readDeviceTimeZone(): string | null {
  try {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    return isTimeZone(timeZone) ? timeZone : null
  }
  catch {
    return null
  }
}

/**
 * What only the browser knows, applied right AFTER hydration (never during it): the device's time zone (kept in
 * a cookie so the next server render already uses it), the device's language when none was chosen, and a clock.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const timeZone = useTimeZone()
  const timeZoneCookie = useTimeZoneCookie()
  const isLocaleChosen = useLocaleChosen()
  const locale = useLocaleState()
  const settings = useSiteSettings()
  const now = useNow()
  let isApplied = false

  nuxtApp.hook('app:suspense:resolve', () => {
    if (isApplied) return
    isApplied = true
    const deviceZone = readDeviceTimeZone()
    if (deviceZone) {
      timeZoneCookie.value = deviceZone
      timeZone.value = deviceZone
    }
    if (!isLocaleChosen.value) locale.value = negotiateLocale(navigator.languages ?? [], settings.value.defaultLocale)
    now.value = Date.now()
    window.setInterval(() => {
      now.value = Date.now()
    }, CLOCK_TICK_MS)
  })
})
