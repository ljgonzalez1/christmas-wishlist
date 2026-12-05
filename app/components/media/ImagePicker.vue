<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useI18n } from '~/composables/i18n'
import type { ImageUpload } from '~/services/api/multipart-body'
import { detectImageKind } from '~/utils/image/image-sniffing'
import type { PhotoSource } from '~/utils/image/photo-metadata'
import type { CameraFacing } from '~/utils/media/camera-stream'
import type { FileChannel, PhotoSourceButtonsHandle } from '~/utils/media/photo-channels'

/**
 * Gift photo: a file, drag & drop, paste, the phone's cameras or a live camera (HTTPS). Every photo goes through
 * the editor first (16.13.0: crop, turn, mirror, draw; components/media/PhotoEditor); then it is checked and
 * converted in the browser before being sent. Device-dependent
 * buttons appear after mounting (server rendering shows the generic ones). Offline or in maintenance nothing can be
 * sent, so no photo is taken in (16.13.0): the buttons give way to a hint.
 */
type PickerChannel = FileChannel | CameraFacing

const upload = defineModel<ImageUpload | null>({ default: null })
const props = withDefaults(defineProps<{ initialFile?: File | null, previewUrl?: string | null, required?: boolean, label?: string, error?: string | null }>(), {
  initialFile: null, previewUrl: null, required: false, label: undefined, error: null,
})
const { translate } = useI18n()
const connection = useConnectionState()
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const baseId = useId()
const preview = ref<string | null>(props.previewUrl)
const infoText = ref('')
const errorMessage = ref('')
const isCameraOpen = ref(false)
const cameraFacing = ref<CameraFacing>('environment')
const sourceButtons = ref<PhotoSourceButtonsHandle | null>(null)
/** The raw file waiting in the crop step and where it came from (for "retake") */
const fileToCrop = ref<File | null>(null)
const cropSource = ref<PhotoSource>('upload')
let lastChannel: PickerChannel = 'file'
let ownPreviewUrl: string | null = null

onMounted(() => {
  if (props.initialFile) void openCropStep(props.initialFile, 'drop')
})
onBeforeUnmount(() => {
  if (ownPreviewUrl) URL.revokeObjectURL(ownPreviewUrl)
})

/** Nothing is uploaded yet: a file that looks like an image goes to the crop step. */
async function openCropStep(file: File | null | undefined, source: PhotoSource): Promise<void> {
  if (!file || isReadOnly.value) return
  errorMessage.value = ''
  if (!(await detectImageKind(file))) {
    errorMessage.value = translate('image.notImage')
    return
  }
  cropSource.value = source
  fileToCrop.value = file
}

function describePreparedPhoto(file: File, url: string): void {
  const image = new Image()
  image.onload = () => {
    const format = file.type === 'image/webp' ? 'WebP' : 'JPEG'
    infoText.value = translate('image.info', { width: image.naturalWidth, height: image.naturalHeight, kb: Math.round(file.size / 1024), format })
  }
  image.src = url
}

function acceptCrop(prepared: ImageUpload, url: string): void {
  if (ownPreviewUrl) URL.revokeObjectURL(ownPreviewUrl)
  ownPreviewUrl = url
  preview.value = url
  describePreparedPhoto(prepared.file, url)
  fileToCrop.value = null
  upload.value = prepared
}

function openLiveCamera(facing: CameraFacing): void {
  if (isReadOnly.value) return
  lastChannel = facing
  cameraFacing.value = facing
  isCameraOpen.value = true
}

/** Reopens the channel the last photo came from. */
function retakePhoto(): void {
  fileToCrop.value = null
  void nextTick(() => {
    if (lastChannel === 'user' || lastChannel === 'environment') openLiveCamera(lastChannel)
    else sourceButtons.value?.openFileChannel(lastChannel)
  })
}

function receiveChosenFile(file: File, channel: FileChannel): void {
  lastChannel = channel
  void openCropStep(file, channel === 'file' ? 'upload' : 'camera')
}

function receiveDroppedFile(file: File, source: PhotoSource): void {
  lastChannel = 'file'
  void openCropStep(file, source)
}
</script>

<template>
  <div>
    <span
      :id="`${baseId}-label`"
      class="label"
    >{{ props.label ?? translate('image.label') }}<RequiredMark :is-required="!!props.required" /></span>
    <PhotoDropZone
      :label-id="`${baseId}-label`"
      :hint-id="`${baseId}-hint`"
      :preview-url="preview"
      :has-error="!!(props.error || errorMessage)"
      @browse="sourceButtons?.openFileChannel('file')"
      @receive="receiveDroppedFile"
    />
    <p
      v-if="isReadOnly"
      class="hint"
    >
      {{ translate('crop.readOnly') }}
    </p>
    <PhotoSourceButtons
      v-else
      ref="sourceButtons"
      @choose="receiveChosenFile"
      @open-live="openLiveCamera"
    />
    <p
      v-if="infoText && !errorMessage"
      class="hint"
    >
      {{ infoText }}
    </p>
    <p
      v-if="errorMessage || props.error"
      class="field-error"
      role="alert"
    >
      {{ errorMessage || props.error }}
    </p>
    <ClientOnly>
      <CameraCapture
        :open="isCameraOpen"
        :initial-facing="cameraFacing"
        @close="isCameraOpen = false"
        @capture="photo => openCropStep(photo, 'camera')"
      />
      <BaseModal
        :open="!!fileToCrop"
        :title="translate('crop.title')"
        size="lg"
        @close="fileToCrop = null"
      >
        <PhotoEditor
          :source="fileToCrop"
          :source-kind="cropSource"
          @save="acceptCrop"
          @retake="retakePhoto"
          @cancel="fileToCrop = null"
        />
      </BaseModal>
    </ClientOnly>
  </div>
</template>
