<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { findImageFile } from '~/utils/image/image-preparation'
import type { PhotoSource } from '~/utils/image/photo-metadata'

/**
 * The clickable area of a photo field: shows the preview and accepts drops and pastes. 16.9.0: says plainly what to
 * do — a visible "choose a photo" button, the other ways (drag it, paste it), "drop it here" while dragging, and
 * "change photo" once one is there.
 */
defineProps<{ labelId: string, hintId: string, previewUrl: string | null, hasError: boolean }>()
const emit = defineEmits<{ browse: [], receive: [file: File, source: PhotoSource] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const isDragging = ref(false)

function receiveDrop(event: DragEvent): void {
  isDragging.value = false
  const file = findImageFile(event.dataTransfer?.files)
  if (file) emit('receive', file, 'drop')
}

function receivePaste(event: ClipboardEvent): void {
  const file = findImageFile(event.clipboardData?.items)
  if (!file) return
  event.preventDefault()
  emit('receive', file, 'paste')
}

function selectBorderClass(hasError: boolean): string {
  if (isDragging.value) return 'border-gold-400 bg-gold-400/10'
  return hasError ? 'border-bad' : 'border-line-soft hover:border-gold-400'
}
</script>

<template>
  <div
    role="button"
    tabindex="0"
    :aria-labelledby="labelId"
    :aria-describedby="hintId"
    class="no-particles relative grid min-h-44 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed bg-surface-soft p-3 text-center transition"
    :class="selectBorderClass(hasError)"
    @click="emit('browse')"
    @keydown.enter.prevent="emit('browse')"
    @keydown.space.prevent="emit('browse')"
    @dragenter.prevent="isDragging = true"
    @dragover.prevent="isDragging = true"
    @dragleave.prevent="isDragging = false"
    @drop.prevent.stop="receiveDrop"
    @paste="receivePaste"
  >
    <div
      v-if="isDragging"
      class="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-gold-400/25 text-lg font-extrabold"
      aria-hidden="true"
    >
      {{ translate('image.dropNow') }}
    </div>
    <template v-if="previewUrl">
      <img
        :src="previewUrl"
        :alt="translate('image.preview')"
        class="max-h-72 w-auto rounded-xl object-contain"
      >
      <span class="btn btn-ghost btn-sm pointer-events-none mt-2 bg-surface/90">{{ translate('image.change') }}</span>
      <span
        :id="hintId"
        class="sr-only"
      >{{ translate('image.dropHint', { min: settings.photoMinSide }) }}</span>
    </template>
    <div
      v-else
      class="grid justify-items-center gap-1.5"
    >
      <span
        class="text-4xl"
        aria-hidden="true"
      >📷</span>
      <span class="text-lg font-extrabold">{{ translate('image.addTitle') }}</span>
      <span class="btn btn-primary btn-sm pointer-events-none">{{ translate('image.choose') }}</span>
      <span class="text-sm">{{ translate('image.dropTitle') }}</span>
      <span
        :id="hintId"
        class="text-xs text-muted"
      >{{ translate('image.dropHint', { min: settings.photoMinSide }) }}</span>
    </div>
  </div>
</template>
