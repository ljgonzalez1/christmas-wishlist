<script setup lang="ts">
import type { LottieIconName } from '#shared/constants/lottie-icons'

/** A small round button of a summary row (16.10.0): an animated icon, its label read aloud and shown on hover. */
withDefaults(defineProps<{ icon: LottieIconName, label: string, isDanger?: boolean }>(), { isDanger: false })
</script>

<template>
  <button
    type="button"
    class="btn btn-ghost btn-icon size-9 min-h-9 text-base sm:size-10 sm:min-h-10"
    :class="{ 'text-bad': isDanger }"
    :aria-label="label"
    :title="label"
  >
    <LottieIcon :name="icon" />
  </button>
</template>
