<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useI18n } from '~/composables/i18n'

/** 16.13.0: zoom of the croppers with buttons (and pinch or the wheel on the picture): no slider. 1× to 4×. */
const props = defineProps<{ label: string, zoom: number }>()
const emit = defineEmits<{ change: [zoom: number] }>()
const { translate } = useI18n()
const MIN_ZOOM = TUNING.appComponentsMediaZoomButtons.MIN_ZOOM
const MAX_ZOOM = TUNING.appComponentsMediaZoomButtons.MAX_ZOOM
const STEP = TUNING.appComponentsMediaZoomButtons.STEP

function changeBy(direction: 1 | -1): void {
  emit('change', Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, props.zoom * (direction === 1 ? STEP : 1 / STEP))))
}
</script>

<template>
  <div
    class="flex items-center justify-center gap-2"
    role="group"
    :aria-label="label"
  >
    <button
      type="button"
      class="btn btn-ghost btn-icon"
      :aria-label="translate('crop.zoomOut')"
      :disabled="zoom <= MIN_ZOOM"
      @click="changeBy(-1)"
    >
      −
    </button>
    <span class="min-w-14 text-center text-sm font-semibold tabular-nums">{{ zoom.toFixed(1) }}×</span>
    <button
      type="button"
      class="btn btn-ghost btn-icon"
      :aria-label="translate('crop.zoomIn')"
      :disabled="zoom >= MAX_ZOOM"
      @click="changeBy(1)"
    >
      +
    </button>
  </div>
</template>
