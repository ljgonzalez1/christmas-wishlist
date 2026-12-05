<script setup lang="ts">
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useI18n } from '~/composables/i18n'
import type { ImageUpload } from '~/services/api/multipart-body'
import { readExifSummary } from '~/utils/image/exif-reader'
import { buildPhotoMetadata } from '~/utils/image/photo-metadata'
import { canUseLiveCamera } from '~/utils/media/camera-stream'

/**
 * Choose (upload / selfie / webcam) and crop the profile photo BEFORE uploading. Emits the final 256×256 image with
 * the original's metadata (never GPS), or null to remove the photo. Where the change is saved at once (`confirm`: the
 * profile pages, 16.4) a dialog asks before replacing or removing the photo; the sign-up keeps it as a draft.
 * Offline or in maintenance the photo cannot change (16.13.0): a hint instead of the buttons.
 */
type AvatarChannel = 'file' | 'front' | 'live'

const props = withDefaults(defineProps<{ name: string, currentUrl?: string | null, confirm?: boolean }>(), { currentUrl: null, confirm: false })
const emit = defineEmits<{ change: [upload: ImageUpload | null] }>()
const { translate } = useI18n()
const { requestConfirmation } = useConfirmDialog()
const connection = useConnectionState()
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const fileToCrop = ref<File | null>(null)
const preview = ref<string | null>(props.currentUrl)
const isCropOpen = ref(false)
const isCameraOpen = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const frontCameraInput = ref<HTMLInputElement | null>(null)
const isTouchDevice = ref(false)
const hasLiveCamera = ref(false)
let lastChannel: AvatarChannel = 'file'

watch(() => props.currentUrl, (url) => {
  preview.value = url
})
onMounted(() => {
  isTouchDevice.value = window.matchMedia('(pointer: coarse)').matches
  hasLiveCamera.value = canUseLiveCamera()
})

function openCropStep(file: File | null | undefined, channel: AvatarChannel): void {
  if (!file) return
  lastChannel = channel
  fileToCrop.value = file
  isCropOpen.value = true
}

function receiveChosenFile(event: Event, channel: 'file' | 'front'): void {
  const input = event.target as HTMLInputElement
  openCropStep(input.files?.[0], channel)
  input.value = ''
}

/** Saved at once: ask first (the current photo would be replaced or removed) */
async function confirmChange(kind: 'change' | 'remove'): Promise<boolean> {
  if (!props.confirm || !props.currentUrl) return true
  return await requestConfirmation(kind === 'change'
    ? { title: translate('avatar.confirmChangeTitle'), message: translate('avatar.confirmChangeMessage'), confirmLabel: translate('avatar.confirmChange') }
    : { title: translate('avatar.confirmRemoveTitle'), message: translate('avatar.confirmRemoveMessage'), confirmLabel: translate('avatar.confirmRemove'), isDanger: true })
}

async function acceptCrop(file: File, url: string): Promise<void> {
  const original = fileToCrop.value
  const metadata = original ? buildPhotoMetadata({ original, exif: await readExifSummary(original), source: lastChannel === 'file' ? 'upload' : 'camera', crop: null, originalSize: null }) : null
  isCropOpen.value = false
  if (!(await confirmChange('change'))) return
  preview.value = url
  emit('change', { file, metadata })
}

function retakePhoto(): void {
  isCropOpen.value = false
  void nextTick(() => {
    if (lastChannel === 'front') frontCameraInput.value?.click()
    else if (lastChannel === 'live') isCameraOpen.value = true
    else fileInput.value?.click()
  })
}

async function removePhoto(): Promise<void> {
  if (!(await confirmChange('remove'))) return
  preview.value = null
  emit('change', null)
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-4">
    <UserAvatar
      :name="props.name || '?'"
      :url="preview"
      size="xl"
    />
    <p
      v-if="isReadOnly"
      class="hint min-w-0 flex-1"
    >
      {{ translate('crop.readOnly') }}
    </p>
    <div
      v-else
      class="flex min-w-0 flex-1 flex-wrap gap-2"
    >
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="fileInput?.click()"
      >
        {{ translate('avatar.upload') }}
      </button>
      <button
        v-if="isTouchDevice"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="frontCameraInput?.click()"
      >
        {{ translate('avatar.selfie') }}
      </button>
      <button
        v-if="hasLiveCamera && !isTouchDevice"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="isCameraOpen = true"
      >
        {{ translate('avatar.webcam') }}
      </button>
      <button
        v-if="preview"
        type="button"
        class="btn btn-danger btn-sm"
        @click="removePhoto"
      >
        {{ translate('common.remove') }}
      </button>
    </div>
    <input
      ref="fileInput"
      type="file"
      tabindex="-1"
      aria-hidden="true"
      accept="image/*"
      class="hidden"
      @change="receiveChosenFile($event, 'file')"
    >
    <input
      ref="frontCameraInput"
      type="file"
      tabindex="-1"
      aria-hidden="true"
      accept="image/*"
      capture="user"
      class="hidden"
      @change="receiveChosenFile($event, 'front')"
    >
    <BaseModal
      :open="isCropOpen"
      :title="translate('avatar.crop')"
      size="sm"
      @close="isCropOpen = false"
    >
      <AvatarCropper
        :source="fileToCrop"
        @done="acceptCrop"
        @retake="retakePhoto"
        @cancel="isCropOpen = false"
      />
    </BaseModal>
    <ClientOnly>
      <CameraCapture
        :open="isCameraOpen"
        initial-facing="user"
        @close="isCameraOpen = false"
        @capture="photo => openCropStep(photo, 'live')"
      />
    </ClientOnly>
  </div>
</template>
