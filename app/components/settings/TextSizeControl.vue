<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { TEXT_SCALES } from '#shared/domain/display-preferences'
import { useI18n } from '~/composables/i18n'

/** Text size slider (discrete steps) with a preview sentence. */
const props = defineProps<{ scale: number }>()
const emit = defineEmits<{ change: [scale: number] }>()
const { translate } = useI18n()
const sliderId = useId()
const DEFAULT_STEP = TUNING.appComponentsSettingsTextSizeControl.DEFAULT_STEP
const percent = computed(() => Math.round(props.scale * 100))
const stepIndex = computed({
  get: () => {
    const index = TEXT_SCALES.findIndex(scale => Math.abs(scale - props.scale) < 0.01)
    return index < 0 ? DEFAULT_STEP : index
  },
  set: (index: number) => emit('change', TEXT_SCALES[index] ?? 1),
})
const fillPercent = computed(() => (stepIndex.value / (TEXT_SCALES.length - 1)) * 100)
</script>

<template>
  <div>
    <label
      :for="sliderId"
      class="label"

      data-no-mark
    >{{ translate('a11y.textSize') }} · {{ percent }} %</label>
    <div class="flex items-center gap-3">
      <span
        class="text-sm font-bold"
        aria-hidden="true"
      >A</span>
      <input
        :id="sliderId"
        v-model.number="stepIndex"
        type="range"
        min="0"
        :max="TEXT_SCALES.length - 1"
        step="1"
        class="ln-range flex-1"
        :style="{ '--fill': `${fillPercent}%` }"
        :aria-valuetext="`${percent} %`"
      >
      <span
        class="text-2xl font-bold"
        aria-hidden="true"
      >A</span>
    </div>
    <p class="glass-soft mt-2 p-3">
      {{ translate('a11y.preview') }}
    </p>
  </div>
</template>
