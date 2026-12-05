<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { createSeededRandom } from '~/utils/seeded-random'

/** Decorative stars and snow, laid out from fixed seeds (identical on the server and in the browser). */
const props = withDefaults(defineProps<{ stars?: number, snow?: number }>(), { stars: 22, snow: 18 })
const STAR_SEED = TUNING.appComponentsDecorAppBackground.STAR_SEED
const SNOW_SEED = TUNING.appComponentsDecorAppBackground.SNOW_SEED

const stars = computed(() => {
  const random = createSeededRandom(STAR_SEED)
  return Array.from({ length: props.stars }, (_, index) => ({
    index,
    left: (random() * 100).toFixed(2),
    top: (random() * 100).toFixed(2),
    size: (8 + random() * 10).toFixed(1),
    delay: (random() * 6).toFixed(2),
    duration: (3 + random() * 4).toFixed(2),
    showsOnPhones: index % 2 === 0,
  }))
})

const flakes = computed(() => {
  const random = createSeededRandom(SNOW_SEED)
  return Array.from({ length: props.snow }, (_, index) => ({
    index,
    left: (random() * 100).toFixed(2),
    size: (2 + random() * 4).toFixed(1),
    delay: (-random() * 18).toFixed(2),
    duration: (12 + random() * 14).toFixed(2),
    drift: Math.round(-30 + random() * 60),
    showsOnPhones: index % 2 === 0,
  }))
})
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 z-0 overflow-hidden"
  >
    <svg
      v-for="star in stars"
      :key="`star${star.index}`"
      aria-hidden="true"
      viewBox="0 0 24 24"
      class="absolute animate-twinkle text-gold-300 drop-shadow-[0_0_6px_rgba(255,224,102,0.8)]"
      :class="star.showsOnPhones ? '' : 'max-sm:hidden'"
      :style="{ left: `${star.left}%`, top: `${star.top}%`, width: `${star.size}px`, height: `${star.size}px`, animationDelay: `${star.delay}s`, animationDuration: `${star.duration}s` }"
    >
      <path
        fill="currentColor"
        d="M12 0 14 10 24 12 14 14 12 24 10 14 0 12 10 10Z"
      />
    </svg>
    <span
      v-for="flake in flakes"
      :key="`flake${flake.index}`"
      class="absolute -top-4 animate-snow rounded-full bg-white/80 dark:bg-white/60"
      :class="flake.showsOnPhones ? '' : 'max-sm:hidden'"
      :style="{ 'left': `${flake.left}%`, 'width': `${flake.size}px`, 'height': `${flake.size}px`, 'animationDelay': `${flake.delay}s`, 'animationDuration': `${flake.duration}s`, '--drift': `${flake.drift}px` }"
    />
  </div>
</template>
