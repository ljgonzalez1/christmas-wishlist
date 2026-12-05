<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * Loading indicator: the bauble animation once mounted (a CSS spinner until then, so server rendering and
 * hydration match). Announces "Loading…" to screen readers.
 */
type LoaderSize = 'sm' | 'md' | 'lg'

withDefaults(defineProps<{ size?: LoaderSize, label?: string }>(), { size: 'md' })
const { translate } = useI18n()
const SIZE_CLASSES: Record<LoaderSize, string> = { sm: 'size-8', md: 'size-16', lg: 'size-24' }
const isAnimationReady = ref(false)
</script>

<template>
  <span
    role="status"
    class="relative inline-grid place-items-center"
    :class="SIZE_CLASSES[size]"
  >
    <span class="sr-only">{{ label ?? translate('common.loading') }}</span>
    <span
      v-if="!isAnimationReady"
      class="spinner size-1/2 text-primary"
      aria-hidden="true"
    />
    <LottiePlayer
      name="loader"
      class="absolute inset-0 size-full"
      @ready="isAnimationReady = true"
    />
  </span>
</template>
