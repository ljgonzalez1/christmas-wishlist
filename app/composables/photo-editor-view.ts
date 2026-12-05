import type { Ref } from 'vue'
import { FULL_CROP, restorePoint, type CropHandle, type NormalizedPoint, type PixelSize } from '~/utils/image/photo-edit-geometry'
import { drawCropOverlay, findCropHandle, fitImageRect, isInsideRect, measureZoomShift, placeCrop, type ScreenPoint, type ScreenRect } from '~/utils/image/photo-edit-overlay'
import { drawEditedPhoto, type EditSource } from '~/utils/image/photo-edit-render'
import type { PhotoEditorState } from './photo-editor'

/**
 * The photo editor's screen (16.13.0): the whole turned photo fitted in the stage, with the crop over it. One finger
 * or the mouse: the crop tool drags a corner, a side or the whole crop (outside it, moves the view); the pen and the
 * eraser draw. Two fingers move and zoom; the wheel zooms where the pointer is; buttons zoom from the middle.
 * No sliders. Drawn on the next frame after any change, at the screen's pixel density (at most 2×).
 */
const MIN_ZOOM = 1
const MAX_ZOOM = 8
const STEP_ZOOM = 1.4
const WHEEL_ZOOM = 1.12
const PADDING = 16
const MAX_PIXEL_RATIO = 2

type Gesture
  = | { kind: 'crop', handle: CropHandle, start: ScreenPoint }
    | { kind: 'pan', start: ScreenPoint, panX: number, panY: number }
    | { kind: 'draw' }
    | { kind: 'pinch', distance: number, zoom: number, center: ScreenPoint, panX: number, panY: number }

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

function readMiddle(first: ScreenPoint, second: ScreenPoint): ScreenPoint {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
}

export function usePhotoEditorView(canvas: Ref<HTMLCanvasElement | null>, editor: PhotoEditorState) {
  const zoom = ref(1)
  let panX = 0
  let panY = 0
  let source: EditSource | null = null
  let original: PixelSize = { width: 1, height: 1 }
  let layer: HTMLCanvasElement | null = null
  let gesture: Gesture | null = null
  let frame = 0
  const pointers = new Map<number, ScreenPoint>()

  function readStage(): PixelSize {
    return { width: canvas.value?.clientWidth || 1, height: canvas.value?.clientHeight || 1 }
  }

  /** Where the whole turned photo is on screen (CSS pixels). */
  function readImageRect(): ScreenRect {
    return fitImageRect(readStage(), editor.oriented.value, { zoom: zoom.value, panX, panY }, PADDING)
  }

  function render(): void {
    frame = 0
    const element = canvas.value
    if (!element || !source) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    const stage = readStage()
    const width = Math.round(stage.width * ratio)
    const height = Math.round(stage.height * ratio)
    layer ??= document.createElement('canvas')
    for (const surface of [element, layer]) if (surface.width !== width || surface.height !== height) Object.assign(surface, { width, height })
    const context = element.getContext('2d')
    if (!context) return
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, width, height)
    context.imageSmoothingQuality = 'high'
    const rect = readImageRect()
    const edit = editor.edit.value
    const placement = { original, edit, crop: FULL_CROP, destination: { width: rect.width * ratio, height: rect.height * ratio }, offset: { x: rect.left * ratio, y: rect.top * ratio } }
    drawEditedPhoto({ context, source, placement, strokeLayer: layer })
    drawCropOverlay(context, { width, height }, placeCrop(rect, edit.crop), ratio, editor.tool.value === 'crop')
  }

  function requestRender(): void {
    if (!frame && typeof requestAnimationFrame !== 'undefined') frame = requestAnimationFrame(render)
  }

  /** `screen`: what is drawn (a smaller copy is fine); `size`: the original's size in pixels. */
  function showSource(screen: EditSource | null, size: PixelSize): void {
    source = screen
    original = size
    fitView()
  }

  function fitView(): void {
    zoom.value = 1
    panX = panY = 0
    requestRender()
  }

  function zoomAt(focus: ScreenPoint, factor: number): void {
    const next = clampZoom(zoom.value * factor)
    ;({ panX, panY } = measureZoomShift(readStage(), { panX, panY }, focus, focus, next / zoom.value))
    zoom.value = next
    if (next === MIN_ZOOM) panX = panY = 0
    requestRender()
  }

  function zoomBy(direction: 1 | -1): void {
    const stage = readStage()
    zoomAt({ x: stage.width / 2, y: stage.height / 2 }, direction === 1 ? STEP_ZOOM : 1 / STEP_ZOOM)
  }

  function readPointer(event: PointerEvent | WheelEvent): ScreenPoint {
    const bounds = canvas.value?.getBoundingClientRect()
    return { x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0) }
  }

  /** A screen point → the same point of the original photo (shares of its width and height). */
  function readOriginalPoint(pointer: ScreenPoint): NormalizedPoint {
    const rect = readImageRect()
    return restorePoint({ x: (pointer.x - rect.left) / rect.width, y: (pointer.y - rect.top) / rect.height }, editor.edit.value)
  }

  function startPinch(): void {
    const [first, second] = [...pointers.values()]
    if (!first || !second) return
    gesture = { kind: 'pinch', distance: Math.hypot(first.x - second.x, first.y - second.y) || 1, zoom: zoom.value, center: readMiddle(first, second), panX, panY }
  }

  function startSingle(pointer: ScreenPoint): void {
    const rect = readImageRect()
    const handle = editor.tool.value === 'crop' ? findCropHandle(placeCrop(rect, editor.edit.value.crop), pointer) : null
    if (handle) {
      editor.beginCropDrag()
      gesture = { kind: 'crop', handle, start: pointer }
    }
    else if (editor.tool.value !== 'crop' && isInsideRect(rect, pointer)) {
      editor.beginStroke(readOriginalPoint(pointer))
      gesture = { kind: 'draw' }
    }
    else gesture = { kind: 'pan', start: pointer, panX, panY }
  }

  function startGesture(event: PointerEvent): void {
    canvas.value?.setPointerCapture?.(event.pointerId)
    const point = readPointer(event)
    pointers.set(event.pointerId, point)
    if (pointers.size === 2) {
      if (gesture?.kind === 'draw') editor.cancelStroke()
      if (gesture?.kind === 'crop') editor.endCropDrag()
      startPinch()
    }
    else if (pointers.size === 1) startSingle(point)
  }

  function movePointer(event: PointerEvent): void {
    if (!pointers.has(event.pointerId)) return
    const point = readPointer(event)
    pointers.set(event.pointerId, point)
    if (!gesture) return
    if (gesture.kind === 'pinch') {
      const [first, second] = [...pointers.values()]
      if (!first || !second) return
      const next = clampZoom(gesture.zoom * Math.hypot(first.x - second.x, first.y - second.y) / gesture.distance)
      ;({ panX, panY } = measureZoomShift(readStage(), gesture, gesture.center, readMiddle(first, second), next / gesture.zoom))
      zoom.value = next
    }
    else if (gesture.kind === 'crop') {
      const rect = readImageRect()
      editor.moveCropDrag(gesture.handle, { x: (point.x - gesture.start.x) / rect.width, y: (point.y - gesture.start.y) / rect.height })
    }
    else if (gesture.kind === 'pan') {
      panX = gesture.panX + point.x - gesture.start.x
      panY = gesture.panY + point.y - gesture.start.y
    }
    else editor.extendStroke(readOriginalPoint(point))
    requestRender()
  }

  function releasePointer(event: PointerEvent): void {
    if (!pointers.delete(event.pointerId)) return
    if (gesture?.kind === 'crop') editor.endCropDrag()
    if (gesture?.kind === 'draw') editor.endStroke()
    // The finger left after a pinch: nothing jumps, the next touch starts anew
    gesture = null
  }

  function zoomWithWheel(event: WheelEvent): void {
    zoomAt(readPointer(event), event.deltaY < 0 ? WHEEL_ZOOM : 1 / WHEEL_ZOOM)
  }

  watch([editor.edit, editor.tool], requestRender)
  let observer: ResizeObserver | null = null
  onMounted(() => {
    observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(requestRender)
    if (canvas.value) observer?.observe(canvas.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    if (frame) cancelAnimationFrame(frame)
    if (layer) Object.assign(layer, { width: 0, height: 0 })
  })

  return { zoom, showSource, fitView, zoomBy, startGesture, movePointer, releasePointer, zoomWithWheel, requestRender }
}
