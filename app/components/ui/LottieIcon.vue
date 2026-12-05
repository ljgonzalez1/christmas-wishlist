<script setup lang="ts">
import type { LottieIconName } from '#shared/constants/lottie-icons'
import type { LottiePlayerHandle } from '~/utils/lottie/lottie-player-handle'

/**
 * A still icon in the text colour that plays its animation once whenever the button or link around it is clicked
 * or tapped, and when a mouse moves onto it (16.4: the gear turns, the bell rings…). Reduced motion keeps it still.
 * Always decorative: the host carries the label.
 */
defineProps<{ name: LottieIconName }>()
const anchor = ref<HTMLElement | null>(null)
const player = ref<LottiePlayerHandle | null>(null)
let hostElement: HTMLElement | null = null

function playOnce(): void {
  player.value?.playSegment(null, false)
}

/** Only a real mouse: a finger's tap already plays it on click */
function playOnHover(event: PointerEvent): void {
  if (event.pointerType === 'mouse') playOnce()
}

onMounted(() => {
  hostElement = anchor.value?.closest<HTMLElement>('button, a, [role="menuitem"], label') ?? null
  hostElement?.addEventListener('click', playOnce)
  hostElement?.addEventListener('pointerenter', playOnHover)
})
onBeforeUnmount(() => {
  hostElement?.removeEventListener('click', playOnce)
  hostElement?.removeEventListener('pointerenter', playOnHover)
})
</script>

<template>
  <span
    ref="anchor"
    class="inline-grid size-[1.25em] shrink-0 place-items-center"
    aria-hidden="true"
  >
    <LottiePlayer
      ref="player"
      :name="`icon-${name}`"
      :autoplay="false"
      :loop="false"
      :still="0"
      monochrome
      class="size-full"
    />
  </span>
</template>
