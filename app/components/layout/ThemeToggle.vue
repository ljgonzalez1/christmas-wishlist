<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { readThemePreference, THEME_ICONS, THEME_PREFERENCES } from '~/utils/theme-options'

/**
 * Theme: automatic → light → dark (kept in a cookie). It shows the PREFERENCE, which the server already knows from
 * the cookie, so the icon is the same in server rendering and in the browser.
 */
const colorMode = useColorMode()
const { translate } = useI18n()
const preference = computed(() => readThemePreference(colorMode.preference))
const label = computed(() => `${translate('theme.change')}: ${translate(`theme.${preference.value}`)}`)

function selectNextTheme(): void {
  const nextIndex = (THEME_PREFERENCES.indexOf(preference.value) + 1) % THEME_PREFERENCES.length
  colorMode.preference = THEME_PREFERENCES[nextIndex]!
}
</script>

<template>
  <button
    type="button"
    class="btn btn-ghost btn-icon"
    :title="label"
    :aria-label="label"
    @click="selectNextTheme"
  >
    <span aria-hidden="true">{{ THEME_ICONS[preference] }}</span>
  </button>
</template>
