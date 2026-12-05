<script setup lang="ts">
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { useI18n } from '~/composables/i18n'
import { useLocalePreference } from '~/composables/locale-preference'
import { readThemePreference, THEME_PREFERENCES } from '~/utils/theme-options'

/** Language, regional format (or "follow this device") and colour theme. */
const { translate } = useI18n()
const { locale, isChosen, chooseLocale } = useLocalePreference()
const colorMode = useColorMode()
const fieldIds = { locale: useId(), theme: useId() }
const THEME_LABEL_KEYS = { system: 'theme.systemShort', light: 'theme.lightShort', dark: 'theme.darkShort' } as const

const chosenLocale = computed<LocaleCode | null>({
  get: () => (isChosen.value ? locale.value : null),
  set: (code) => {
    void chooseLocale(code)
  },
})
const themePreference = computed({
  get: () => readThemePreference(colorMode.preference),
  set: (preference: string) => {
    colorMode.preference = readThemePreference(preference)
  },
})
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('settings.language') }}
    </h2>
    <div class="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <div>
        <span class="label">{{ translate('lang.title') }}</span>
        <LangSwitcher />
      </div>
      <div>
        <label
          :for="fieldIds.locale"
          class="label"
        >{{ translate('lang.regional') }}<RequiredMark :is-required="false" /></label>
        <LocaleSelect
          :id="fieldIds.locale"
          v-model="chosenLocale"
        />
        <p class="hint">
          {{ translate('lang.regionalHint') }}
        </p>
      </div>
      <div>
        <label
          :for="fieldIds.theme"
          class="label"
        >{{ translate('theme.title') }}<RequiredMark :is-required="true" /></label>
        <select
          :id="fieldIds.theme"
          v-model="themePreference"
          class="input"
        >
          <option
            v-for="preference in THEME_PREFERENCES"
            :key="preference"
            :value="preference"
          >
            {{ translate(THEME_LABEL_KEYS[preference]) }}
          </option>
        </select>
        <p class="hint">
          {{ translate('theme.hint') }}
        </p>
      </div>
    </div>
  </section>
</template>
