import { TUNING } from '#shared/config/tuning'
import type { MessageKey } from '#shared/i18n/message-types'
import { selectCameraDeniedKey } from './permission-help'

export type CameraFacing = 'user' | 'environment'

export interface CameraRequest {
  facing: CameraFacing
  idealWidth: number
  idealHeight?: number
  /** A camera chosen in the list (computers with several cameras) */
  deviceId?: string | null
}

export interface CameraDevice {
  deviceId: string
  label: string
}

/** The part of navigator.mediaDevices the camera uses (injected in tests). */
export interface CameraDevices {
  getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream>
  enumerateDevices(): Promise<MediaDeviceInfo[]>
}

const JPEG_QUALITY = TUNING.appUtilsMediaCameraStream.JPEG_QUALITY
/** A camera another program just released (or a driver still starting) often answers a moment later */
const BUSY_RETRY_DELAY_MS = 350
/** Refusals that no other constraint or camera can solve */
const FINAL_ERRORS = new Set(['NotAllowedError', 'SecurityError'])
/** The camera exists but is held by another program or failed to start */
const BUSY_ERRORS = new Set(['NotReadableError', 'AbortError', 'TrackStartError'])

/** Live camera needs a secure context (HTTPS or localhost); elsewhere the file picker (with `capture`) is used. */
export function canUseLiveCamera(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia
}

function readErrorName(error: unknown): string {
  return (error as { name?: unknown } | null)?.name?.toString() ?? ''
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

/**
 * The constraints tried in order: the chosen camera, the preferred facing at a good size, the facing alone, any
 * camera. Every desktop driver accepts at least one of them; "ideal" values never make a request fail by themselves,
 * but some drivers (and Firefox with exact sizes) still refuse combinations, hence the plainer steps.
 */
export function buildCameraAttempts(request: CameraRequest): MediaTrackConstraints[] {
  const size: MediaTrackConstraints = { width: { ideal: request.idealWidth }, ...(request.idealHeight ? { height: { ideal: request.idealHeight } } : {}) }
  const attempts: MediaTrackConstraints[] = []
  if (request.deviceId) attempts.push({ deviceId: { exact: request.deviceId }, ...size }, { deviceId: { exact: request.deviceId } })
  attempts.push({ facingMode: { ideal: request.facing }, ...size }, { facingMode: { ideal: request.facing } }, {})
  return attempts
}

async function requestVideo(devices: CameraDevices, video: MediaTrackConstraints): Promise<MediaStream> {
  return await devices.getUserMedia({ video: Object.keys(video).length ? video : true, audio: false })
}

/**
 * Opens a camera whatever the device: each set of constraints in turn, a busy camera once more after a short pause,
 * and finally every camera the browser lists, one by one. A refused permission stops at once (asking again would
 * not change the answer).
 */
export async function openCameraStream(request: CameraRequest, devices: CameraDevices = navigator.mediaDevices): Promise<MediaStream> {
  let lastError: unknown = new DOMException('No camera', 'NotFoundError')
  const tryConstraints = async (video: MediaTrackConstraints): Promise<MediaStream | null> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await requestVideo(devices, video)
      }
      catch (error) {
        lastError = error
        const name = readErrorName(error)
        if (FINAL_ERRORS.has(name)) throw error
        if (!BUSY_ERRORS.has(name) || attempt > 0) return null
        await waitFor(BUSY_RETRY_DELAY_MS)
      }
    }
    return null
  }
  for (const video of buildCameraAttempts(request)) {
    const stream = await tryConstraints(video)
    if (stream) return stream
  }
  const cameras = await listCameras(devices).catch(() => [])
  for (const camera of cameras.filter(entry => entry.deviceId && entry.deviceId !== request.deviceId)) {
    const stream = await tryConstraints({ deviceId: { exact: camera.deviceId } })
    if (stream) return stream
  }
  throw lastError
}

/** Cameras of this device (their names appear once the permission was given). */
export async function listCameras(devices: CameraDevices = navigator.mediaDevices): Promise<CameraDevice[]> {
  const entries = await devices.enumerateDevices()
  return entries.filter(entry => entry.kind === 'videoinput').map((entry, index) => ({ deviceId: entry.deviceId, label: entry.label || `#${index + 1}` }))
}

export function stopCameraStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach(track => track.stop())
}

/** The camera that ended up open and whether it faces the person (webcams report no facing: they do). */
export function describeOpenCamera(stream: MediaStream): { deviceId: string | null, facesUser: boolean } {
  const settings = stream.getVideoTracks()[0]?.getSettings() ?? {}
  return { deviceId: settings.deviceId ?? null, facesUser: settings.facingMode !== 'environment' }
}

/**
 * Shows the stream in the video element and resolves once the first frame has a size (or after a few seconds);
 * autoplay may be refused, then the frame still arrives because the element is muted and inline.
 */
export async function attachCameraStream(video: HTMLVideoElement, stream: MediaStream, timeoutMs = 6000): Promise<boolean> {
  video.srcObject = stream
  video.muted = true
  video.playsInline = true
  const hasFrame = (): boolean => video.videoWidth > 0 && video.videoHeight > 0
  const ready = hasFrame()
    ? Promise.resolve()
    : new Promise<void>((resolve) => {
        const finishWaiting = (): void => {
          if (!hasFrame()) return
          video.removeEventListener('loadedmetadata', finishWaiting)
          video.removeEventListener('resize', finishWaiting)
          video.removeEventListener('playing', finishWaiting)
          resolve()
        }
        video.addEventListener('loadedmetadata', finishWaiting)
        video.addEventListener('resize', finishWaiting)
        video.addEventListener('playing', finishWaiting)
      })
  await video.play().catch(() => undefined)
  return await Promise.race([ready.then(() => true), waitFor(timeoutMs).then(hasFrame)])
}

export function selectCameraErrorKey(error: unknown): MessageKey {
  const name = readErrorName(error)
  if (FINAL_ERRORS.has(name)) return selectCameraDeniedKey(navigator)
  if (BUSY_ERRORS.has(name)) return 'camera.busy'
  return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'camera.notFound' : 'camera.failed'
}

/** The current frame as a JPEG file, oriented as the preview showed it. */
export async function captureVideoFrame(video: HTMLVideoElement, isMirrored: boolean): Promise<File | null> {
  const width = video.videoWidth
  const height = video.videoHeight
  if (!width || !height) return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null
  if (isMirrored) {
    context.translate(width, 0)
    context.scale(-1, 1)
  }
  context.drawImage(video, 0, 0, width, height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
  return blob ? new File([blob], 'camera.jpg', { type: 'image/jpeg' }) : null
}
