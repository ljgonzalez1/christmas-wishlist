<script setup lang="ts">
import { EDIT_SHAPES, PEN_COLORS, STROKE_SIZES, type EditorTool, type EditShapeKey } from '~/composables/photo-editor'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'

/**
 * What the chosen tool offers (16.13.0): the crop's shapes; the pen's eight colors and five widths; the eraser's
 * widths. Buttons only, no sliders.
 */
const props = defineProps<{ tool: EditorTool, shapeKey: EditShapeKey }>()
const penColor = defineModel<string>('color', { required: true })
const strokeSize = defineModel<number>('size', { required: true })
const emit = defineEmits<{ shape: [key: EditShapeKey] }>()
const { translate } = useI18n()
/** How big each width's dot looks (px) */
const DOT_SIZES = [6, 9, 13, 18, 24]
const COLOR_LABELS: Record<typeof PEN_COLORS[number]['key'], MessageKey> = {
  black: 'crop.colors.black', white: 'crop.colors.white', red: 'crop.colors.red', orange: 'crop.colors.orange',
  yellow: 'crop.colors.yellow', green: 'crop.colors.green', blue: 'crop.colors.blue', purple: 'crop.colors.purple',
}
</script>

<template>
  <div
    v-if="props.tool === 'crop'"
    role="radiogroup"
    :aria-label="translate('crop.shape')"
    class="no-scrollbar flex gap-1.5 overflow-x-auto"
  >
    <button
      v-for="shape in EDIT_SHAPES"
      :key="shape.key"
      type="button"
      role="radio"
      :aria-checked="props.shapeKey === shape.key"
      class="btn btn-sm shrink-0"
      :class="props.shapeKey === shape.key ? 'btn-primary' : 'btn-ghost'"
      @click="emit('shape', shape.key)"
    >
      {{ shape.key === 'free' ? translate('crop.free') : shape.key }}
    </button>
  </div>
  <div
    v-else
    class="flex flex-wrap items-center gap-x-4 gap-y-2"
  >
    <div
      v-if="props.tool === 'pen'"
      role="radiogroup"
      :aria-label="translate('crop.color')"
      class="flex flex-wrap gap-1.5"
    >
      <button
        v-for="color in PEN_COLORS"
        :key="color.key"
        type="button"
        role="radio"
        :aria-checked="penColor === color.value"
        :aria-label="translate(COLOR_LABELS[color.key])"
        :title="translate(COLOR_LABELS[color.key])"
        class="size-8 rounded-full border-2 shadow-sm transition-transform"
        :class="penColor === color.value ? 'scale-110 border-primary ring-2 ring-primary/40' : 'border-line-soft'"
        :style="{ backgroundColor: color.value }"
        @click="penColor = color.value"
      />
    </div>
    <div
      role="radiogroup"
      :aria-label="translate('crop.size')"
      class="flex items-center gap-1"
    >
      <button
        v-for="(size, index) in STROKE_SIZES"
        :key="size"
        type="button"
        role="radio"
        :aria-checked="strokeSize === size"
        :aria-label="translate('crop.sizeName', { index: index + 1, total: STROKE_SIZES.length })"
        class="grid size-9 place-items-center rounded-lg"
        :class="strokeSize === size ? 'bg-primary-soft ring-2 ring-primary/50' : 'hover:bg-surface-soft'"
        @click="strokeSize = size"
      >
        <span
          class="block rounded-full"
          :class="props.tool === 'eraser' ? 'border-2 border-fg/60' : ''"
          :style="{ width: `${DOT_SIZES[index]}px`, height: `${DOT_SIZES[index]}px`, backgroundColor: props.tool === 'pen' ? penColor : 'transparent' }"
        />
      </button>
    </div>
  </div>
</template>
