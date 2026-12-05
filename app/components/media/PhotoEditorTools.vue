<script setup lang="ts">
import type { EditorTool } from '~/composables/photo-editor'
import { useI18n } from '~/composables/i18n'

/**
 * The photo editor's tools (16.13.0): crop, pen or eraser (one at a time), and the actions: turn left or right,
 * mirror, undo and back to the original photo.
 */
const tool = defineModel<EditorTool>({ required: true })
defineProps<{ canUndo: boolean, canReset: boolean }>()
const emit = defineEmits<{ rotate: [direction: 1 | -1], mirror: [], undo: [], reset: [] }>()
const { translate } = useI18n()
const TOOLS = [
  { key: 'crop', glyph: '✂️', label: 'crop.toolCrop' },
  { key: 'pen', glyph: '✏️', label: 'crop.toolPen' },
  { key: 'eraser', glyph: '🧽', label: 'crop.toolEraser' },
] as const
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5">
    <div
      role="radiogroup"
      :aria-label="translate('crop.tools')"
      class="flex gap-1 rounded-xl bg-surface-soft p-1"
    >
      <button
        v-for="option in TOOLS"
        :key="option.key"
        type="button"
        role="radio"
        :aria-checked="tool === option.key"
        class="btn btn-sm"
        :class="tool === option.key ? 'btn-primary' : 'btn-ghost'"
        @click="tool = option.key"
      >
        <span aria-hidden="true">{{ option.glyph }}</span>
        <span class="max-sm:sr-only">{{ translate(option.label) }}</span>
      </button>
    </div>
    <div class="ml-auto flex flex-wrap gap-1">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :title="translate('crop.rotateLeft')"
        :aria-label="translate('crop.rotateLeft')"
        @click="emit('rotate', -1)"
      >
        ⟲
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :title="translate('crop.rotateRight')"
        :aria-label="translate('crop.rotateRight')"
        @click="emit('rotate', 1)"
      >
        ⟳
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :title="translate('crop.mirror')"
        :aria-label="translate('crop.mirror')"
        @click="emit('mirror')"
      >
        ⇋
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :title="translate('crop.undo')"
        :aria-label="translate('crop.undo')"
        :disabled="!canUndo"
        @click="emit('undo')"
      >
        ↶
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :title="translate('crop.reset')"
        :aria-label="translate('crop.reset')"
        :disabled="!canReset"
        @click="emit('reset')"
      >
        <span aria-hidden="true">↺</span> <span class="max-sm:sr-only">{{ translate('crop.resetShort') }}</span>
      </button>
    </div>
  </div>
</template>
