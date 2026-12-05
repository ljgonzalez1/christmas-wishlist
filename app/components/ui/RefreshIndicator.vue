<script setup lang="ts">
import { useRefreshingCount } from '~/composables/cached-data'
import { useI18n } from '~/composables/i18n'

/**
 * While a page shown from its kept copy is being brought up to date (composables/cached-data.ts): the bauble
 * spinner (Lottie) in a small frosted pill at the bottom corner, above the phone's bottom bar. Only after a short
 * moment, so a quick answer never blinks it.
 */
const SHOW_AFTER_MS = 250
const refreshing = useRefreshingCount()
const { translate } = useI18n()
const isShown = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(() => refreshing.value > 0, (isBusy) => {
  clearTimeout(timer)
  if (!isBusy) {
    isShown.value = false
    return
  }
  timer = setTimeout(() => {
    isShown.value = true
  }, SHOW_AFTER_MS)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="ln-card">
    <div
      v-if="isShown"
      role="status"
      class="ln-refresh-indicator glass-strong"
    >
      <LottiePlayer
        name="loader"
        class="size-7 shrink-0"
      />
      <span class="text-xs font-bold">{{ translate('common.updating') }}</span>
    </div>
  </Transition>
</template>
