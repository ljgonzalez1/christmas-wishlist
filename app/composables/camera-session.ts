import type { Ref } from 'vue'
import { TUNING } from '#shared/config/tuning'
import { isCameraBlocked, selectCameraDeniedKey } from '~/utils/media/permission-help'
import {
  attachCameraStream, canUseLiveCamera, type CameraDevice, type CameraFacing, captureVideoFrame, describeOpenCamera, listCameras,
  openCameraStream, selectCameraErrorKey, stopCameraStream,
} from '~/utils/media/camera-stream'
import { useI18n } from './i18n'

const IDEAL_WIDTH = TUNING.appComponentsMediaCameraCapture.IDEAL_WIDTH
const IDEAL_HEIGHT = TUNING.appComponentsMediaCameraCapture.IDEAL_HEIGHT

/**
 * One live camera session: opening (plainer settings and every listed camera before giving up), waiting for the
 * <video> to exist and for the first real frame, switching cameras, capturing, and releasing the camera when the
 * page is hidden or the window closes.
 */
export function useCameraSession(video: Ref<HTMLVideoElement | null>, isOpen: () => boolean, initialFacing: () => CameraFacing) {
  const { translate } = useI18n()
  const facing = ref<CameraFacing>(initialFacing())
  const cameras = ref<CameraDevice[]>([])
  const selectedCamera = ref<string | null>(null)
  const isMirrored = ref(false)
  const errorMessage = ref('')
  const isStarting = ref(false)
  const isReady = ref(false)
  let stream: MediaStream | null = null
  /** Each start gets a number: a slower earlier start that finishes late is discarded */
  let startNumber = 0

  function stopCamera(): void {
    startNumber++
    stopCameraStream(stream)
    stream = null
    isReady.value = false
    isStarting.value = false
    if (video.value) video.value.srcObject = null
  }

  /** The <video> exists only while the dialog is open: wait for it instead of attaching to nothing. */
  async function waitForVideoElement(): Promise<HTMLVideoElement | null> {
    for (let frame = 0; frame < 30 && !video.value; frame++) await new Promise(resolve => requestAnimationFrame(resolve))
    return video.value
  }

  async function showStream(opened: MediaStream, current: number): Promise<void> {
    stream = opened
    const camera = describeOpenCamera(opened)
    selectedCamera.value = camera.deviceId
    isMirrored.value = camera.facesUser
    cameras.value = await listCameras().catch(() => [])
    const element = await waitForVideoElement()
    if (!element || current !== startNumber) return
    isReady.value = await attachCameraStream(element, opened)
    if (!isReady.value) errorMessage.value = translate('camera.noPicture')
  }

  async function startCamera(): Promise<void> {
    stopCamera()
    const current = startNumber
    errorMessage.value = ''
    if (!canUseLiveCamera()) {
      errorMessage.value = translate('camera.needsHttps')
      return
    }
    if (await isCameraBlocked()) {
      errorMessage.value = translate(selectCameraDeniedKey(navigator))
      return
    }
    isStarting.value = true
    try {
      const opened = await openCameraStream({ facing: facing.value, idealWidth: IDEAL_WIDTH, idealHeight: IDEAL_HEIGHT, deviceId: selectedCamera.value })
      if (current !== startNumber) return stopCameraStream(opened)
      await showStream(opened, current)
    }
    catch (error) {
      if (current === startNumber) errorMessage.value = translate(selectCameraErrorKey(error))
    }
    finally {
      if (current === startNumber) isStarting.value = false
    }
  }

  function switchFacing(): void {
    facing.value = facing.value === 'user' ? 'environment' : 'user'
    selectedCamera.value = null
    void startCamera()
  }

  function chooseCamera(deviceId: string): void {
    selectedCamera.value = deviceId
    void startCamera()
  }

  async function capture(): Promise<File | null> {
    if (!video.value || !isReady.value) return null
    const photo = await captureVideoFrame(video.value, isMirrored.value)
    if (!photo) errorMessage.value = translate('camera.noPicture')
    return photo
  }

  /** A hidden page keeps no camera on (phones would freeze it anyway); it opens again when the page returns. */
  function followVisibility(): void {
    if (!isOpen()) return
    if (document.visibilityState === 'hidden') stopCamera()
    else if (!stream) void startCamera()
  }

  watch(isOpen, (open) => {
    if (!open) return stopCamera()
    facing.value = initialFacing()
    void startCamera()
  })
  onMounted(() => {
    document.addEventListener('visibilitychange', followVisibility)
    if (isOpen()) void startCamera()
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', followVisibility)
    stopCamera()
  })

  return { facing, cameras, selectedCamera, isMirrored, errorMessage, isStarting, isReady, startCamera, stopCamera, switchFacing, chooseCamera, capture }
}
