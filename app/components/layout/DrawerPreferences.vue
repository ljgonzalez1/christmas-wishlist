<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useLocalePreference } from '~/composables/locale-preference'
import { LANGUAGE_OPTIONS } from '~/utils/language-options'
import { readThemePreference, THEME_ICONS, THEME_PREFERENCES } from '~/utils/theme-options'

/** Language and theme buttons of the side drawer. */
const { translate, language } = useI18n()
const { chooseLanguage } = useLocalePreference()
const colorMode = useColorMode()
const themePreference = computed(() => readThemePreference(colorMode.preference))
</script>

<template>
  <section
    class="grid gap-2 border-t border-line-soft pt-3"
    :aria-label="translate('lang.title')"
  >
    <p class="px-1 text-xs font-bold uppercase tracking-wider text-muted">
      {{ translate('lang.title') }}
    </p>
    <div class="grid grid-cols-3 gap-1.5">
      <button
        v-for="option in LANGUAGE_OPTIONS"
        :key="option.language"
        type="button"
        class="btn btn-sm h-auto flex-col gap-1 px-1 py-1.5 text-xs"
        :class="language === option.language ? 'btn-primary' : 'btn-ghost'"
        :aria-pressed="language === option.language"
        :lang="option.language"
        @click="chooseLanguage(option.language)"
      >
        <component
          :is="option.flag"
          class="h-3.5 shrink-0"
          :class="option.flagWidthClass"
        />
        <span class="w-full truncate">{{ translate(`lang.${option.language}`) }}</span>
      </button>
    </div>
    <p class="px-1 pt-1 text-xs font-bold uppercase tracking-wider text-muted">
      {{ translate('theme.title') }}
    </p>
    <div class="grid grid-cols-3 gap-1.5">
      <button
        v-for="theme in THEME_PREFERENCES"
        :key="theme"
        type="button"
        class="btn btn-sm h-auto flex-col gap-0.5 px-1 py-1.5 text-xs"
        :class="themePreference === theme ? 'btn-primary' : 'btn-ghost'"
        :aria-pressed="themePreference === theme"
        @click="colorMode.preference = theme"
      >
        <span
          aria-hidden="true"
          class="text-base leading-none"
        >{{ THEME_ICONS[theme] }}</span>
        <span class="w-full truncate">{{ translate(`theme.${theme}Short`) }}</span>
      </button>
    </div>
  </section>
</template>
