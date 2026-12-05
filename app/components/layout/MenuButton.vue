<script setup lang="ts">
import type { BudgetMarker } from '~/composables/budget-status'
import { useI18n } from '~/composables/i18n'
import { useSideMenuOpen } from '~/composables/navigation'
import type { LottiePlayerHandle } from '~/utils/lottie/lottie-player-handle'

/** ☰ button that opens the side drawer (the icon morphs into ✕). A marker shows what waits inside (the budget). */
defineProps<{ marker?: BudgetMarker | null }>()
const MORPH_SEGMENT = { from: 0, to: 19 }
const { translate } = useI18n()
const isSideMenuOpen = useSideMenuOpen()
const iconPlayer = ref<LottiePlayerHandle | null>(null)

watch(isSideMenuOpen, (isOpen) => {
  const segment = isOpen ? MORPH_SEGMENT : { from: MORPH_SEGMENT.to, to: MORPH_SEGMENT.from }
  iconPlayer.value?.playSegment(segment, false)
})
</script>

<template>
  <button
    type="button"
    class="ln-hover-nudge btn btn-icon relative shrink-0 border-0 bg-transparent text-fg hover:bg-primary-soft"
    :aria-label="translate('nav.openMenu')"
    :aria-expanded="isSideMenuOpen"
    aria-haspopup="dialog"
    @click="isSideMenuOpen = true"
  >
    <LottiePlayer
      ref="iconPlayer"
      name="menu"
      :autoplay="false"
      :loop="false"
      :still="0"
      monochrome
      class="size-6"
    />
    <BudgetMarker
      v-if="marker"
      :marker="marker"
      floating
      class="top-1.5! right-1!"
    />
  </button>
</template>
