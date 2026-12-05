import type { Component } from 'vue'
import type { Language } from '#shared/i18n/locale-codes'
import FlagEs from '~/components/icons/FlagEs.vue'
import FlagUk from '~/components/icons/FlagUk.vue'

/** The languages with the flag shown next to them (the regional format is chosen in Settings). */
export interface LanguageOption {
  language: Language
  flag: Component
  /** Flags have different proportions (the Union Jack is wider) */
  flagWidthClass: string
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { language: 'es', flag: FlagEs, flagWidthClass: 'w-6' },
  { language: 'en', flag: FlagUk, flagWidthClass: 'w-8' },
]
