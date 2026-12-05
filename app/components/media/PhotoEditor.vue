<script setup lang="ts">
import { usePhotoEditor } from '~/composables/photo-editor'
import { usePhotoEditorView } from '~/composables/photo-editor-view'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { ImageUpload } from '~/services/api/multipart-body'
import { readExifSummary, type ExifSummary } from '~/utils/image/exif-reader'
import { describeImageError } from '~/utils/image/image-error'
import { assertGiftPhotoSize, decodeImage } from '~/utils/image/image-preparation'
import { prepareEditedPhoto } from '~/utils/image/photo-edit-export'
import { makeScreenCopy } from '~/utils/image/photo-edit-render'
import { buildPhotoMetadata, type PhotoSource, type QuarterRotation } from '~/utils/image/photo-metadata'

/**
 * The photo editor (16.13.0): crop with handles, turn, mirror, pen (8 colors, 5 widths), eraser, undo, reset; zoom
 * with fingers, wheel or buttons. "Save" makes the edited photo at 8192 px or as large as the device can (utils/
 * image/photo-edit-export); one left as it came goes as before. `allowRetake` false: a saved photo being edited.
 */
const props = withDefaults(defineProps<{ source: File | null, sourceKind?: PhotoSource, allowRetake?: boolean }>(), { sourceKind: 'upload', allowRetake: true })
const emit = defineEmits<{ save: [upload: ImageUpload, previewUrl: string], retake: [], cancel: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const canvas = ref<HTMLCanvasElement | null>(null)
const editor = usePhotoEditor()
const view = usePhotoEditorView(canvas, editor)
const errorMessage = ref('')
const isSaving = ref(false)
let original: ImageBitmap | null = null
let exif: ExifSummary = { takenAt: null, camera: null }
/** 16.13.1: each opening counts; one that finishes after a newer one was asked for is dropped */
let openingCount = 0
/** A moment for the spinner to paint before the heavy drawing takes the thread */
const SPINNER_PAINT_MS = 30
const hint = computed(() => (editor.tool.value === 'pen' ? translate('crop.hintPen') : editor.tool.value === 'eraser' ? translate('crop.hintEraser') : translate('crop.hint')))

async function openSource(file: File | null): Promise<void> {
  const opening = ++openingCount
  errorMessage.value = ''
  original?.close()
  original = null
  view.showSource(null, { width: 1, height: 1 })
  if (!file) return
  try {
    const summary = await readExifSummary(file)
    const bitmap = await decodeImage(file)
    if (opening !== openingCount) return bitmap.close()
    exif = summary
    original = bitmap
    editor.startWith({ width: bitmap.width, height: bitmap.height })
    view.showSource(makeScreenCopy(bitmap), { width: bitmap.width, height: bitmap.height })
    assertGiftPhotoSize(bitmap, settings.value.photoMinSide)
  }
  catch (error) {
    if (opening === openingCount) errorMessage.value = describeImageError(error, translate, 'image.unreadable')
  }
}

async function saveEdit(): Promise<void> {
  if (!original || !props.source) return
  isSaving.value = true
  errorMessage.value = ''
  try {
    await new Promise(resolve => setTimeout(resolve, SPINNER_PAINT_MS))
    const edit = editor.edit.value
    const { prepared, area } = await prepareEditedPhoto(original, edit, settings.value.photoMinSide)
    const rotation = ((edit.quarterTurns * 90) % 360) as QuarterRotation
    const crop = { area, aspect: editor.shapeKey.value === 'free' ? 'original' : editor.shapeKey.value, rotation }
    const metadata = buildPhotoMetadata({ original: props.source, exif, source: props.sourceKind, crop, originalSize: { width: original.width, height: original.height } })
    emit('save', { file: prepared.file, metadata }, prepared.previewUrl)
  }
  catch (error) {
    errorMessage.value = describeImageError(error, translate, 'image.convertFailed')
  }
  finally {
    isSaving.value = false
  }
}

/** The keyboard: + and − zoom, 0 shows the whole photo */
function zoomWithKeys(event: KeyboardEvent): void {
  if (event.key === '+' || event.key === '=') view.zoomBy(1)
  else if (event.key === '-') view.zoomBy(-1)
  else if (event.key === '0') view.fitView()
  else return
  event.preventDefault()
}

watch(() => props.source, file => void openSource(file), { immediate: true })
onBeforeUnmount(() => original?.close())
</script>

<template>
  <div class="grid gap-2 sm:gap-3">
    <PhotoEditorTools
      v-model="editor.tool.value"
      :can-undo="editor.canUndo.value"
      :can-reset="editor.canReset.value"
      @rotate="direction => editor.rotate(direction)"
      @mirror="editor.flipPicture()"
      @undo="editor.restorePrevious()"
      @reset="editor.reset()"
    />
    <PhotoEditorOptions
      v-model:color="editor.penColor.value"
      v-model:size="editor.strokeSize.value"
      :tool="editor.tool.value"
      :shape-key="editor.shapeKey.value"
      @shape="key => editor.chooseShape(key)"
    />
    <p
      v-if="errorMessage"
      class="field-error ln-shake"
      role="alert"
    >
      {{ errorMessage }}
    </p>
    <div class="ln-edit-stage relative h-[min(58dvh,560px)] w-full overflow-hidden rounded-2xl">
      <canvas
        ref="canvas"
        class="block size-full touch-none"
        :class="editor.tool.value === 'crop' ? 'cursor-move' : 'cursor-crosshair'"
        tabindex="0"
        role="img"
        :aria-label="translate('crop.aria')"
        @pointerdown.prevent="view.startGesture"
        @pointermove="view.movePointer"
        @pointerup="view.releasePointer"
        @pointercancel="view.releasePointer"
        @wheel.prevent="view.zoomWithWheel"
        @keydown="zoomWithKeys"
      />
      <div class="absolute bottom-2 right-2 flex gap-1">
        <button
          type="button"
          class="btn btn-icon btn-sm bg-surface-strong"
          :aria-label="translate('crop.zoomOut')"
          @click="view.zoomBy(-1)"
        >
          −
        </button>
        <button
          type="button"
          class="btn btn-icon btn-sm bg-surface-strong"
          :aria-label="translate('crop.zoomIn')"
          @click="view.zoomBy(1)"
        >
          +
        </button>
        <button
          type="button"
          class="btn btn-sm bg-surface-strong"
          @click="view.fitView()"
        >
          {{ translate('crop.zoomFit') }}
        </button>
      </div>
      <div
        v-if="isSaving"
        class="absolute inset-0 grid place-items-center bg-black/45 text-white"
        role="status"
      >
        <span class="flex items-center gap-2 font-semibold"><span
          class="spinner"
          aria-hidden="true"
        /> {{ translate('crop.preparing') }}</span>
      </div>
    </div>
    <p class="text-center text-xs text-muted sm:text-sm">
      {{ hint }}
    </p>
    <div class="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('cancel')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        v-if="allowRetake"
        type="button"
        class="btn btn-ghost"
        @click="emit('retake')"
      >
        {{ sourceKind === 'camera' ? translate('crop.retake') : translate('crop.another') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="isSaving || (!!errorMessage && !original)"
        @click="saveEdit"
      >
        <span
          v-if="isSaving"
          class="spinner"
        />{{ translate('crop.save') }}
      </button>
    </div>
  </div>
</template>
