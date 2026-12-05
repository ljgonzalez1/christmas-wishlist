import { TUNING } from '#shared/config/tuning'
import type { Ref } from 'vue'
import type { SourceArea } from '~/utils/image/image-preparation'

/** An image the cropper can draw (a decoded bitmap or a rotated canvas copy). */
export type CropSource = ImageBitmap | HTMLCanvasElement

interface PointerPosition {
  x: number
  y: number
}

const MIN_ZOOM = TUNING.appComposablesCropViewport.MIN_ZOOM
const MAX_ZOOM = TUNING.appComposablesCropViewport.MAX_ZOOM
const WHEEL_ZOOM_IN = TUNING.appComposablesCropViewport.WHEEL_ZOOM_IN
const WHEEL_ZOOM_OUT = TUNING.appComposablesCropViewport.WHEEL_ZOOM_OUT
const KEYBOARD_ZOOM_STEP = TUNING.appComposablesCropViewport.KEYBOARD_ZOOM_STEP
const MAX_PIXEL_RATIO = TUNING.appComposablesCropViewport.MAX_PIXEL_RATIO
const MIN_ASPECT = TUNING.appComposablesCropViewport.MIN_ASPECT
const MAX_ASPECT = TUNING.appComposablesCropViewport.MAX_ASPECT
const ARROW_DIRECTIONS: Record<string, PointerPosition> = { ArrowLeft: { x: 1, y: 0 }, ArrowRight: { x: -1, y: 0 }, ArrowUp: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 } }

function measureDistance(first: PointerPosition, second: PointerPosition): number {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

/**
 * The crop viewport shared by the photo and avatar croppers: drag to move, wheel/pinch/slider/keyboard to zoom.
 * The image always covers the viewport. Internal coordinates use a fixed width; the canvas may be shown smaller.
 * Free framing ("original" shape): the frame starts as the WHOLE photo (nothing cut) and its width and height can be
 * cut separately (cropX, cropY: the share of the photo's width and height kept, 0.2–1), then moved and zoomed.
 */
export function useCropViewport(canvas: Ref<HTMLCanvasElement | null>, viewportWidth: number, keyboardStep: number) {
  const viewportHeight = ref(viewportWidth)
  const zoom = ref(1)
  /** Share of the photo's width and height the frame keeps at zoom 1 (free framing only) */
  const cropX = ref(1)
  const cropY = ref(1)
  let frameAspect = 0
  const pointers = new Map<number, PointerPosition>()
  let source: CropSource | null = null
  let offsetX = 0
  let offsetY = 0
  let baseScale = 1
  let pinchStartDistance = 0
  let pinchStartZoom = 1

  const readScale = () => baseScale * zoom.value
  /** Screen pixels → internal coordinates */
  function readScreenRatio(): number {
    const bounds = canvas.value?.getBoundingClientRect()
    return viewportWidth / (bounds?.width || viewportWidth)
  }

  function keepImageCovering(): void {
    if (!source) return
    offsetX = Math.min(0, Math.max(viewportWidth - source.width * readScale(), offsetX))
    offsetY = Math.min(0, Math.max(viewportHeight.value - source.height * readScale(), offsetY))
  }

  function drawViewport(): void {
    const element = canvas.value
    const context = element?.getContext('2d')
    if (!element || !context || !source) return
    const pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
    element.width = viewportWidth * pixelRatio
    element.height = viewportHeight.value * pixelRatio
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    context.clearRect(0, 0, viewportWidth, viewportHeight.value)
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, offsetX, offsetY, source.width * readScale(), source.height * readScale())
  }

  /**
   * Fits a new image (aspect 0 = free framing: the image's own proportions, cut by cropX/cropY) centred and
   * unzoomed. With free framing and nothing cut, the whole photo fits the frame exactly.
   */
  function showSource(image: CropSource | null, aspect: number): void {
    source = image
    frameAspect = aspect
    if (!image) return
    if (aspect) {
      cropX.value = 1
      cropY.value = 1
    }
    const keptWidth = image.width * (aspect ? 1 : cropX.value)
    const keptHeight = image.height * (aspect ? 1 : cropY.value)
    const ratio = aspect || keptWidth / keptHeight
    viewportHeight.value = Math.round(viewportWidth / Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, ratio)))
    baseScale = Math.max(viewportWidth / keptWidth, viewportHeight.value / keptHeight)
    zoom.value = 1
    offsetX = (viewportWidth - image.width * baseScale) / 2
    offsetY = (viewportHeight.value - image.height * baseScale) / 2
    void nextTick(drawViewport)
  }

  /** Free framing: cuts the photo's width (x) or height (y) to a share of it, keeping the centre of what is shown. */
  function changeCrop(axis: 'x' | 'y', share: number): void {
    if (!source || frameAspect) return
    const scale = readScale()
    const centerX = (viewportWidth / 2 - offsetX) / scale
    const centerY = (viewportHeight.value / 2 - offsetY) / scale
    const zoomLevel = zoom.value
    const target = axis === 'x' ? cropX : cropY
    target.value = Math.min(1, Math.max(0.2, share))
    showSource(source, 0)
    zoom.value = zoomLevel
    offsetX = viewportWidth / 2 - centerX * readScale()
    offsetY = viewportHeight.value / 2 - centerY * readScale()
    keepImageCovering()
    void nextTick(drawViewport)
  }

  /** Zooms around a point of the viewport (its centre by default). */
  function changeZoom(level: number, centerX = viewportWidth / 2, centerY = viewportHeight.value / 2): void {
    const previousScale = readScale()
    zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level))
    offsetX = centerX - ((centerX - offsetX) / previousScale) * readScale()
    offsetY = centerY - ((centerY - offsetY) / previousScale) * readScale()
    keepImageCovering()
    drawViewport()
  }

  function panBy(deltaX: number, deltaY: number): void {
    offsetX += deltaX
    offsetY += deltaY
    keepImageCovering()
    drawViewport()
  }

  function startPointer(event: PointerEvent): void {
    (event.target as HTMLElement).setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const [first, second] = [...pointers.values()]
    if (pointers.size !== 2 || !first || !second) return
    pinchStartDistance = measureDistance(first, second)
    pinchStartZoom = zoom.value
  }

  function movePointer(event: PointerEvent): void {
    const previous = pointers.get(event.pointerId)
    if (!previous) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const [first, second] = [...pointers.values()]
    if (pointers.size === 2 && first && second) {
      if (pinchStartDistance > 0) changeZoom(pinchStartZoom * (measureDistance(first, second) / pinchStartDistance))
      return
    }
    const ratio = readScreenRatio()
    panBy((event.clientX - previous.x) * ratio, (event.clientY - previous.y) * ratio)
  }

  function endPointer(event: PointerEvent): void {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinchStartDistance = 0
  }

  function zoomWithWheel(event: WheelEvent): void {
    const bounds = canvas.value?.getBoundingClientRect()
    if (!bounds) return
    const ratio = readScreenRatio()
    changeZoom(zoom.value * (event.deltaY < 0 ? WHEEL_ZOOM_IN : WHEEL_ZOOM_OUT), (event.clientX - bounds.left) * ratio, (event.clientY - bounds.top) * ratio)
  }

  function moveWithKeyboard(event: KeyboardEvent): void {
    const direction = ARROW_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      panBy(direction.x * keyboardStep, direction.y * keyboardStep)
    }
    else if (event.key === '+' || event.key === '=') changeZoom(zoom.value + KEYBOARD_ZOOM_STEP)
    else if (event.key === '-') changeZoom(zoom.value - KEYBOARD_ZOOM_STEP)
  }

  /** The visible part of the image, in image pixels. */
  function readSourceArea(): SourceArea {
    const scale = readScale()
    return { left: Math.round(-offsetX / scale), top: Math.round(-offsetY / scale), width: Math.round(viewportWidth / scale), height: Math.round(viewportHeight.value / scale) }
  }

  return { viewportHeight, zoom, cropX, cropY, showSource, changeZoom, changeCrop, startPointer, movePointer, endPointer, zoomWithWheel, moveWithKeyboard, readSourceArea }
}
