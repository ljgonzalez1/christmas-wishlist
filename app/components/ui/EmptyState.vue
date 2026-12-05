<script setup lang="ts">
/** Nothing to show yet: a small looping Christmas animation (paused when off screen) and a short text. */
withDefaults(defineProps<{ animation?: string, text: string }>(), { animation: 'gift' })
</script>

<template>
  <div class="glass-soft grid place-items-center gap-3 border-2 border-dashed px-4 py-7 text-center sm:px-6 sm:py-10">
    <LottiePlayer
      :name="animation"
      class="size-16 sm:size-20"
    />
    <p class="max-w-prose text-muted">
      {{ text }}
    </p>
    <slot />
  </div>
</template>
