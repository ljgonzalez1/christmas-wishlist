import type { Ref } from 'vue'
import { MEDIA_VIEWER } from '#shared/config/media'

/** Inline style of the zoomed content (property → value). */
type ContentStyle = Record<string, string>

/** A point in the viewport's own coordinates (CSS pixels from its top-left corner). */
interface ViewportPoint {
  left: number
  top: number
}

export interface PanZoomController {
  scale: Readonly<Ref<number>>
  isZoomed: Readonly<Ref<boolean>>
  /** Transform to put on the zoomed content */
  contentStyle: Readonly<Ref<ContentStyle>>
  zoomBy: (factor: number) => void
  reset: () => void
}

/**
 * Zoom and pan for an image inside a fixed viewport, with every common input:
 * pinch (two fingers) and Ctrl/⌘ + wheel (also trackpad pinch) zoom around the fingers/pointer; dragging with one
 * finger or the mouse pans; the wheel pans vertically and Shift + wheel horizontally; double tap/click toggles zoom;
 * +/−/0 and the arrow keys work from the keyboard. Listeners are attached to `viewport` and removed on unmount.
 */
export function usePanZoom(viewport: Ref<HTMLElement | null>): PanZoomController {
  const scale = ref(1)
  const offset = reactive({ left: 0, top: 0 })
  const pointers = new Map<number, ViewportPoint>()
  let pinchStart: { distance: number, scale: number } | null = null
  let lastTapAt = 0

  const isZoomed = computed(() => scale.value > 1 + Number.EPSILON)
  const contentStyle = computed<ContentStyle>(() => ({
    transform: `translate(${offset.left}px, ${offset.top}px) scale(${scale.value})`,
    transformOrigin: '0 0',
    touchAction: 'none',
    willChange: 'transform',
  }))

  function readViewportPoint(event: { clientX: number, clientY: number }): ViewportPoint {
    const bounds = viewport.value?.getBoundingClientRect()
    return { left: event.clientX - (bounds?.left ?? 0), top: event.clientY - (bounds?.top ?? 0) }
  }

  /** Keeps the zoomed content covering the viewport (no empty band can be dragged into view). */
  function clampOffset(): void {
    const width = viewport.value?.clientWidth ?? 0
    const height = viewport.value?.clientHeight ?? 0
    offset.left = Math.min(0, Math.max(width - width * scale.value, offset.left))
    offset.top = Math.min(0, Math.max(height - height * scale.value, offset.top))
  }

  function zoomAround(point: ViewportPoint, nextScale: number): void {
    const bounded = Math.min(MEDIA_VIEWER.maxScale, Math.max(1, nextScale))
    const ratio = bounded / scale.value
    offset.left = point.left - (point.left - offset.left) * ratio
    offset.top = point.top - (point.top - offset.top) * ratio
    scale.value = bounded
    clampOffset()
  }

  function panBy(deltaLeft: number, deltaTop: number): void {
    offset.left += deltaLeft
    offset.top += deltaTop
    clampOffset()
  }

  function readCenter(): ViewportPoint {
    return { left: (viewport.value?.clientWidth ?? 0) / 2, top: (viewport.value?.clientHeight ?? 0) / 2 }
  }

  function zoomBy(factor: number): void {
    zoomAround(readCenter(), scale.value * factor)
  }

  function reset(): void {
    scale.value = 1
    offset.left = 0
    offset.top = 0
  }

  function handleWheel(event: WheelEvent): void {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      zoomAround(readViewportPoint(event), scale.value * Math.exp(-event.deltaY * MEDIA_VIEWER.wheelZoomSpeed))
      return
    }
    if (!isZoomed.value) return
    event.preventDefault()
    const delta = event.deltaY || event.deltaX
    if (event.shiftKey) panBy(-delta, 0)
    else panBy(-event.deltaX, -event.deltaY)
  }

  function measurePinch(): { distance: number, center: ViewportPoint } {
    const [first, second] = [...pointers.values()]
    if (!first || !second) return { distance: 0, center: readCenter() }
    return {
      distance: Math.hypot(first.left - second.left, first.top - second.top),
      center: { left: (first.left + second.left) / 2, top: (first.top + second.top) / 2 },
    }
  }

  function toggleZoomAt(point: ViewportPoint): void {
    if (isZoomed.value) reset()
    else zoomAround(point, MEDIA_VIEWER.doubleTapScale)
  }

  function handlePointerDown(event: PointerEvent): void {
    viewport.value?.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, readViewportPoint(event))
    if (pointers.size === 2) pinchStart = { distance: measurePinch().distance, scale: scale.value }
    if (pointers.size === 1 && event.timeStamp - lastTapAt < MEDIA_VIEWER.doubleTapMs) toggleZoomAt(readViewportPoint(event))
    if (pointers.size === 1) lastTapAt = event.timeStamp
  }

  function handlePointerMove(event: PointerEvent): void {
    const previous = pointers.get(event.pointerId)
    if (!previous) return
    const current = readViewportPoint(event)
    pointers.set(event.pointerId, current)
    if (pointers.size >= 2 && pinchStart && pinchStart.distance > 0) {
      const pinch = measurePinch()
      zoomAround(pinch.center, pinchStart.scale * (pinch.distance / pinchStart.distance))
    }
    else if (pointers.size === 1 && isZoomed.value) {
      panBy(current.left - previous.left, current.top - previous.top)
    }
  }

  function handlePointerEnd(event: PointerEvent): void {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) pinchStart = null
  }

  const KEY_ACTIONS: Record<string, () => void> = {
    '+': () => zoomBy(MEDIA_VIEWER.keyboardZoomStep),
    '=': () => zoomBy(MEDIA_VIEWER.keyboardZoomStep),
    '-': () => zoomBy(1 / MEDIA_VIEWER.keyboardZoomStep),
    '0': reset,
    'ArrowLeft': () => panBy(MEDIA_VIEWER.keyboardPanPx, 0),
    'ArrowRight': () => panBy(-MEDIA_VIEWER.keyboardPanPx, 0),
    'ArrowUp': () => panBy(0, MEDIA_VIEWER.keyboardPanPx),
    'ArrowDown': () => panBy(0, -MEDIA_VIEWER.keyboardPanPx),
  }

  function handleKey(event: KeyboardEvent): void {
    const action = KEY_ACTIONS[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  const LISTENERS = [
    ['wheel', handleWheel], ['pointerdown', handlePointerDown], ['pointermove', handlePointerMove], ['pointerup', handlePointerEnd],
    ['pointercancel', handlePointerEnd], ['keydown', handleKey],
  ] as const

  watch(viewport, (element, previousElement) => {
    for (const [name, listener] of LISTENERS) previousElement?.removeEventListener(name, listener as EventListener)
    for (const [name, listener] of LISTENERS) element?.addEventListener(name, listener as EventListener, { passive: false })
    reset()
  }, { immediate: true })
  onBeforeUnmount(() => {
    for (const [name, listener] of LISTENERS) viewport.value?.removeEventListener(name, listener as EventListener)
  })

  return { scale, isZoomed, contentStyle, zoomBy, reset }
}
