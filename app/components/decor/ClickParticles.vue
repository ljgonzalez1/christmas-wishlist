<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useMotion } from '~/composables/motion'

/** Sparkles on click (browser only; honours the motion preference and stays out of form fields and dialogs). */
interface Particle {
  id: number
  left: number
  top: number
  offsetX: string
  offsetY: string
  color: string
}

const PARTICLES_PER_CLICK = 8
const MAX_PARTICLES = TUNING.appComponentsDecorClickParticles.MAX_PARTICLES
const LIFETIME_MS = TUNING.appComponentsDecorClickParticles.LIFETIME_MS
const COLORS = ['#e8bd4a', '#f05a72', '#4fd197', '#fff4cc']
const IGNORED_TARGETS = 'input, textarea, select, [contenteditable], dialog, .no-particles'
const particles = ref<Particle[]>([])
const { isFullMotion } = useMotion()
let lastParticleId = 0

function createBurst(event: MouseEvent): Particle[] {
  return Array.from({ length: PARTICLES_PER_CLICK }, (_, index) => {
    const angle = (Math.PI * 2 * index) / PARTICLES_PER_CLICK
    const distance = 40 + Math.random() * 45
    return {
      id: ++lastParticleId,
      left: event.clientX,
      top: event.clientY,
      offsetX: `${Math.cos(angle) * distance}px`,
      offsetY: `${Math.sin(angle) * distance}px`,
      color: COLORS[index % COLORS.length]!,
    }
  })
}

function sparkleOnClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null
  if (!isFullMotion.value || !target || target.closest(IGNORED_TARGETS) || particles.value.length > MAX_PARTICLES) return
  const burst = createBurst(event)
  const burstIds = new Set(burst.map(particle => particle.id))
  particles.value = [...particles.value, ...burst]
  setTimeout(() => {
    particles.value = particles.value.filter(particle => !burstIds.has(particle.id))
  }, LIFETIME_MS)
}

onMounted(() => document.addEventListener('click', sparkleOnClick, { passive: true }))
onBeforeUnmount(() => document.removeEventListener('click', sparkleOnClick))
</script>

<template>
  <div
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 z-[70]"
  >
    <span
      v-for="particle in particles"
      :key="particle.id"
      class="absolute size-1.5 animate-pop rounded-full"
      :style="{ 'left': `${particle.left}px`, 'top': `${particle.top}px`, 'background': particle.color, '--px': particle.offsetX, '--py': particle.offsetY }"
    />
  </div>
</template>
