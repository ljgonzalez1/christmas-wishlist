<script setup lang="ts">
import { GIFT_PHOTO_MAX_SIDE } from '#shared/constants/limits'
import { findPhotoMinSideStop, PHOTO_MIN_SIDE_STOPS } from '#shared/media/photo-min-side'
import { useI18n } from '~/composables/i18n'

/**
 * The smallest gift photo the site accepts (16.10.2): a slider from 32 × 32 to 8192 × 8192 px over fixed stops
 * (powers of two and the halfway sizes between them), with a square that grows with it and what the choice means.
 */
const minSide = defineModel<number>({ required: true })
const { translate } = useI18n()
const sliderId = useId()
const hintId = useId()
const LAST_STOP = PHOTO_MIN_SIDE_STOPS.length - 1
/** Under this, photos look blurry when enlarged */
const BLURRY_BELOW = 256
const position = computed(() => findPhotoMinSideStop(minSide.value))
const fillPercent = computed(() => (position.value / LAST_STOP) * 100)
const valueText = computed(() => translate('admin.settings.photoMinSideValue', { side: minSide.value }))
/** The sample square: from a quarter to the whole box along the slider */
const sampleSize = computed(() => `${25 + (position.value / LAST_STOP) * 75}%`)

function selectStop(event: Event): void {
  const index = Number((event.target as HTMLInputElement).value)
  minSide.value = PHOTO_MIN_SIDE_STOPS[Math.min(LAST_STOP, Math.max(0, index))] ?? minSide.value
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:gap-5">
    <div class="grid gap-1">
      <label
        :for="sliderId"
        class="label"
      >{{ translate('admin.settings.photoMinSide') }}<RequiredMark :is-required="true" /></label>
      <p class="title-display text-2xl tabular-nums sm:text-3xl">
        {{ valueText }}
      </p>
      <input
        :id="sliderId"
        type="range"
        min="0"
        :max="LAST_STOP"
        step="1"
        :value="position"
        class="ln-range w-full"
        :style="{ '--fill': `${fillPercent}%` }"
        :aria-valuetext="valueText"
        :aria-describedby="hintId"
        @input="selectStop"
      >
      <p class="flex justify-between text-xs font-semibold text-muted">
        <span>32 px</span>
        <span class="sr-only">{{ translate('admin.settings.photoMinSideEnds') }}</span>
        <span>8192 px</span>
      </p>
    </div>
    <div
      class="glass-soft relative grid size-20 place-items-center sm:size-32"
      aria-hidden="true"
    >
      <span
        class="block rounded-md border-2 border-dashed border-berry-500 bg-berry-500/10 transition-[width,height] duration-200"
        :style="{ width: sampleSize, height: sampleSize }"
      />
    </div>
    <div
      :id="hintId"
      class="col-span-2 grid gap-1.5 text-sm text-muted"
    >
      <p>{{ translate('admin.settings.photoMinSideHint') }}</p>
      <p
        v-if="minSide > GIFT_PHOTO_MAX_SIDE"
        class="font-semibold text-warn"
      >
        {{ translate('admin.settings.photoMinSideLarge') }}
      </p>
      <p
        v-else-if="minSide < BLURRY_BELOW"
        class="font-semibold text-warn"
      >
        {{ translate('admin.settings.photoMinSideSmall') }}
      </p>
    </div>
  </div>
</template>
