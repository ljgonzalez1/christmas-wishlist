<script setup lang="ts">
import { useCameraSession } from '~/composables/camera-session'
import { useI18n } from '~/composables/i18n'
import { canUseLiveCamera, type CameraFacing } from '~/utils/media/camera-stream'

/**
 * Live camera on every device with at least one camera: front/back on phones, a list of cameras on computers with
 * several (see camera-session.ts). "Capture" waits for the first real frame; "Choose a file" is always there (and is
 * the only option without HTTPS).
 */
const props = defineProps<{ open: boolean, initialFacing?: CameraFacing }>()
const emit = defineEmits<{ close: [], capture: [file: File] }>()
const { translate } = useI18n()
const video = ref<HTMLVideoElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const deviceFieldId = useId()
const {
  facing, cameras, selectedCamera, isMirrored, errorMessage, isStarting, isReady, startCamera, stopCamera, switchFacing, chooseCamera, capture,
} = useCameraSession(video, () => props.open, () => props.initialFacing ?? 'environment')
const canSwitchFacing = computed(() => cameras.value.length > 1 && navigator.maxTouchPoints > 0)

function closeCamera(): void {
  stopCamera()
  emit('close')
}

async function takePhoto(): Promise<void> {
  const photo = await capture()
  if (!photo) return
  emit('capture', photo)
  closeCamera()
}

function pickFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  emit('capture', file)
  closeCamera()
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="translate('camera.title')"
    size="md"
    @close="closeCamera"
  >
    <div class="grid gap-3">
      <div
        v-show="!errorMessage"
        class="relative grid min-h-40 place-items-center overflow-hidden rounded-xl bg-black"
      >
        <video
          ref="video"
          class="max-h-[min(60dvh,calc(var(--app-viewport-height,100dvh)*0.6))] w-full object-contain"
          :class="{ '-scale-x-100': isMirrored }"
          playsinline
          muted
          autoplay
        />
        <p
          v-if="isStarting || (!isReady && !errorMessage)"
          class="absolute inset-0 grid place-items-center text-center text-white/85"
        >
          <span><span class="spinner" /> {{ translate('camera.opening') }}</span>
        </p>
      </div>
      <p
        v-if="errorMessage"
        class="field-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>
      <div v-if="cameras.length > 1 && !canSwitchFacing">
        <label
          :for="deviceFieldId"
          class="label"
          data-no-mark
        >{{ translate('camera.device') }}</label>
        <select
          :id="deviceFieldId"
          class="input"
          :value="selectedCamera ?? ''"
          @change="chooseCamera(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="camera in cameras"
            :key="camera.deviceId"
            :value="camera.deviceId"
          >
            {{ camera.label }}
          </option>
        </select>
      </div>
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        :capture="facing"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        @change="pickFile"
      >
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="fileInput?.click()"
      >
        {{ translate('camera.chooseFile') }}
      </button>
      <button
        v-if="canSwitchFacing"
        type="button"
        class="btn btn-ghost"
        :disabled="isStarting"
        @click="switchFacing"
      >
        {{ facing === 'user' ? translate('camera.useBack') : translate('camera.useFront') }}
      </button>
      <button
        v-else-if="errorMessage && canUseLiveCamera()"
        type="button"
        class="btn btn-ghost"
        :disabled="isStarting"
        @click="startCamera"
      >
        {{ translate('camera.retry') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="!isReady || isStarting"
        @click="takePhoto"
      >
        {{ translate('camera.capture') }}
      </button>
    </template>
  </BaseModal>
</template>
