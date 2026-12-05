<script setup lang="ts">
import type { Language } from '#shared/i18n/locale-codes'
import { useI18n } from '~/composables/i18n'
import { useLocalePreference } from '~/composables/locale-preference'
import { LANGUAGE_OPTIONS } from '~/utils/language-options'

/** Globe → the three languages (the regional format is chosen in Settings). */

const { translate, language } = useI18n()
const { chooseLanguage } = useLocalePreference()
const isOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const menuId = useId()

onClickOutside(root, () => {
  isOpen.value = false
})

async function selectLanguage(selected: Language): Promise<void> {
  isOpen.value = false
  await chooseLanguage(selected)
}
</script>

<template>
  <div
    ref="root"
    class="relative"
    @keydown.esc="isOpen = false"
  >
    <button
      type="button"
      class="btn btn-ghost h-11 min-h-11 gap-1 rounded-full px-2.5"
      :aria-label="translate('lang.button', { language: translate(`lang.${language}`) })"
      :aria-expanded="isOpen"
      :aria-controls="menuId"
      aria-haspopup="menu"
      @click="isOpen = !isOpen"
    >
      <IconGlobe class="size-5" />
      <span class="hidden text-xs font-bold uppercase sm:inline">{{ language }}</span>
    </button>
    <Transition name="menu">
      <ul
        v-show="isOpen"
        :id="menuId"
        role="menu"
        class="glass-strong ln-pop absolute right-0 top-full z-50 mt-2 w-48 max-w-[calc(100vw-2rem)] origin-top-right p-1.5"
      >
        <li
          v-for="option in LANGUAGE_OPTIONS"
          :key="option.language"
          role="none"
        >
          <button
            type="button"
            role="menuitemradio"
            :aria-checked="language === option.language"
            class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-semibold hover:bg-primary-soft"
            :class="language === option.language ? 'bg-primary-soft' : ''"
            :lang="option.language"
            @click="selectLanguage(option.language)"
          >
            <component
              :is="option.flag"
              class="h-4 shrink-0"
              :class="option.flagWidthClass"
            />
            <span class="min-w-0 flex-1">{{ translate(`lang.${option.language}`) }}</span>
            <LottieIcon
              v-if="language === option.language"
              name="check"
            />
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>
