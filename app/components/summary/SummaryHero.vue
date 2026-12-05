<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import type { LottiePlayerHandle } from '~/utils/lottie/lottie-player-handle'

/**
 * The summary page's top (16.10.0): its own animation — a Christmas clipboard that fills itself in once, then a star
 * that keeps twinkling — on a glowing tile, with a gold light running along the edge. 16.11.0: just the page's name
 * beside it (no "My gift list" title and no greeting). The animation is drawn after mounting (LottiePlayer), so the
 * server and the browser render the same page.
 */
const { translate } = useI18n()
const player = ref<LottiePlayerHandle | null>(null)

function keepTwinkling(): void {
  player.value?.playSegment('loop', true)
}
</script>

<template>
  <section class="glass ln-summary-hero flex items-center gap-3 overflow-hidden p-2.5 sm:gap-5 sm:p-4">
    <div class="ln-summary-badge ln-pop-in grid size-14 shrink-0 place-items-center rounded-2xl sm:size-20">
      <LottiePlayer
        ref="player"
        name="summary"
        segment="intro"
        :loop="false"
        :label="translate('summary.animation')"
        class="size-12 sm:size-17"
        @complete="keepTwinkling"
      />
    </div>
    <h1 class="title-display min-w-0 text-fluid-h1">
      {{ translate('nav.summary') }}
    </h1>
  </section>
</template>
