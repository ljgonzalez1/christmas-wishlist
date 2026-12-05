<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { useCropViewport } from '~/composables/crop-viewport'
import { useI18n } from '~/composables/i18n'
import { describeImageError } from '~/utils/image/image-error'
import { decodeAvatarSource, renderAvatar } from '~/utils/image/image-preparation'

/** Square crop of the profile photo (drag and zoom); the result is a 256×256 WebP (JPEG where WebP is unavailable). */
const props = defineProps<{ source: File | null }>()
const emit = defineEmits<{ done: [file: File, previewUrl: string], retake: [], cancel: [] }>()
const { translate } = useI18n()
const VIEWPORT_SIDE = TUNING.appComponentsMediaAvatarCropper.VIEWPORT_SIDE
const KEYBOARD_STEP = TUNING.appComponentsMediaAvatarCropper.KEYBOARD_STEP
const SQUARE = TUNING.appComponentsMediaAvatarCropper.SQUARE
const canvas = ref<HTMLCanvasElement | null>(null)
const viewport = useCropViewport(canvas, VIEWPORT_SIDE, KEYBOARD_STEP)
const { zoom } = viewport
const errorMessage = ref('')
let bitmap: ImageBitmap | null = null

async function openSource(file: File | null): Promise<void> {
  errorMessage.value = ''
  bitmap?.close()
  bitmap = null
  if (!file) return
  try {
    bitmap = await decodeAvatarSource(file)
    viewport.showSource(bitmap, SQUARE)
  }
  catch (error) {
    errorMessage.value = describeImageError(error, translate, 'avatar.openFailed')
  }
}

async function confirmCrop(): Promise<void> {
  if (!bitmap) return
  try {
    const avatar = await renderAvatar(bitmap, viewport.readSourceArea())
    emit('done', avatar.file, avatar.previewUrl)
  }
  catch (error) {
    errorMessage.value = describeImageError(error, translate, 'avatar.cropFailed')
  }
}

watch(() => props.source, file => void openSource(file), { immediate: true })
onBeforeUnmount(() => bitmap?.close())
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <p
      v-if="errorMessage"
      class="field-error"
    >
      {{ errorMessage }}
    </p>
    <template v-else>
      <div class="relative aspect-square w-full max-w-[280px] touch-none overflow-hidden rounded-2xl bg-black">
        <canvas
          ref="canvas"
          class="block size-full cursor-grab touch-none active:cursor-grabbing"
          tabindex="0"
          role="img"
          :aria-label="translate('avatar.cropAria')"
          @pointerdown="viewport.startPointer"
          @pointermove="viewport.movePointer"
          @pointerup="viewport.endPointer"
          @pointercancel="viewport.endPointer"
          @wheel.prevent="viewport.zoomWithWheel"
          @keydown="viewport.moveWithKeyboard"
        />
        <div
          class="pointer-events-none absolute inset-0 rounded-full border-2 border-white/85 shadow-[0_0_0_999px_rgba(0,0,0,0.45)]"
          aria-hidden="true"
        />
      </div>
      <ZoomButtons
        class="max-w-[280px]"
        :label="translate('avatar.zoom')"
        :zoom="zoom"
        @change="level => viewport.changeZoom(level)"
      />
    </template>
    <div class="flex w-full flex-wrap justify-end gap-2">
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('cancel')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('retake')"
      >
        {{ translate('crop.retake') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="!!errorMessage"
        @click="confirmCrop"
      >
        {{ translate('avatar.useCrop') }}
      </button>
    </div>
  </div>
</template>
