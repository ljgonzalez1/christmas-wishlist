<script setup lang="ts">
import type { Ref } from 'vue'
import { useI18n } from '~/composables/i18n'
import { canUseLiveCamera, type CameraFacing } from '~/utils/media/camera-stream'
import type { FileChannel, PhotoSourceButtonsHandle } from '~/utils/media/photo-channels'

/** Where a gift photo comes from: a file, the phone's back or front camera, or a live camera (HTTPS). */
const emit = defineEmits<{ choose: [file: File, channel: FileChannel], openLive: [facing: CameraFacing] }>()
const { translate } = useI18n()
const isTouchDevice = ref(false)
const hasLiveCamera = ref(false)
const inputs: Record<FileChannel, Ref<HTMLInputElement | null>> = { file: ref(null), back: ref(null), front: ref(null) }
const fileInput = inputs.file
const backCameraInput = inputs.back
const frontCameraInput = inputs.front

onMounted(() => {
  isTouchDevice.value = window.matchMedia('(pointer: coarse)').matches
  hasLiveCamera.value = canUseLiveCamera()
})

function openFileChannel(channel: FileChannel): void {
  inputs[channel].value?.click()
}

function receiveChosenFile(event: Event, channel: FileChannel): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('choose', file, channel)
}

const handle: PhotoSourceButtonsHandle = { openFileChannel }
defineExpose(handle)
</script>

<template>
  <div class="mt-2 flex flex-wrap gap-2">
    <button
      type="button"
      class="btn btn-ghost btn-sm"
      @click="openFileChannel('file')"
    >
      {{ translate('image.upload') }}
    </button>
    <template v-if="isTouchDevice">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="openFileChannel('back')"
      >
        {{ translate('image.camBack') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="openFileChannel('front')"
      >
        {{ translate('image.camFront') }}
      </button>
    </template>
    <button
      v-if="hasLiveCamera"
      type="button"
      class="btn btn-ghost btn-sm"
      @click="emit('openLive', isTouchDevice ? 'environment' : 'user')"
    >
      {{ isTouchDevice ? translate('image.live') : translate('image.webcam') }}
    </button>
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
      ref="backCameraInput"
      type="file"
      tabindex="-1"
      aria-hidden="true"
      accept="image/*"
      capture="environment"
      class="hidden"
      @change="receiveChosenFile($event, 'back')"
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
  </div>
</template>
