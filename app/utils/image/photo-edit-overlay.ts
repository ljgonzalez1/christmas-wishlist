import type { CropHandle, CropRect } from './photo-edit-geometry'

/**
 * The crop drawn over the photo on screen (16.13.0): outside it dimmed, its border, the thirds and eight handles
 * (corners and sides) while the crop tool is chosen; and which handle a pointer is on.
 */
export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

/** A point on screen (CSS pixels from the stage's top-left corner). */
export interface ScreenPoint {
  x: number
  y: number
}

/** How close (CSS pixels) a pointer must be to grab a handle */
const HANDLE_REACH = 22
const HANDLE_SIZE = 12

/** The crop on screen, from the photo's rectangle on screen. */
export function placeCrop(image: ScreenRect, crop: CropRect): ScreenRect {
  return { left: image.left + crop.x * image.width, top: image.top + crop.y * image.height, width: crop.width * image.width, height: crop.height * image.height }
}

function listHandlePoints(rect: ScreenRect): [CropHandle, number, number][] {
  const right = rect.left + rect.width
  const bottom = rect.top + rect.height
  const middleX = rect.left + rect.width / 2
  const middleY = rect.top + rect.height / 2
  return [
    ['nw', rect.left, rect.top], ['ne', right, rect.top], ['sw', rect.left, bottom], ['se', right, bottom],
    ['n', middleX, rect.top], ['s', middleX, bottom], ['w', rect.left, middleY], ['e', right, middleY],
  ]
}

/** The handle under a pointer (corners first), "move" inside the crop, or null outside it. */
export function findCropHandle(rect: ScreenRect, pointer: ScreenPoint): CropHandle | null {
  for (const [handle, handleX, handleY] of listHandlePoints(rect)) {
    if (Math.abs(pointer.x - handleX) <= HANDLE_REACH && Math.abs(pointer.y - handleY) <= HANDLE_REACH) return handle
  }
  return isInsideRect(rect, pointer) ? 'move' : null
}

/** Dims outside the crop; with `withHandles`, also its thirds and handles. Coordinates in CSS pixels × `scale`. */
export function drawCropOverlay(context: CanvasRenderingContext2D, canvasSize: { width: number, height: number }, rect: ScreenRect, scale: number, withHandles: boolean): void {
  const left = rect.left * scale
  const top = rect.top * scale
  const width = rect.width * scale
  const height = rect.height * scale
  context.save()
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.fillStyle = 'rgb(0 0 0 / 0.55)'
  context.beginPath()
  context.rect(0, 0, canvasSize.width, canvasSize.height)
  context.rect(left, top, width, height)
  context.fill('evenodd')
  context.strokeStyle = 'rgb(255 255 255 / 0.95)'
  context.lineWidth = 1.5 * scale
  context.strokeRect(left, top, width, height)
  if (withHandles) {
    context.strokeStyle = 'rgb(255 255 255 / 0.35)'
    context.lineWidth = scale
    context.beginPath()
    for (const share of [1 / 3, 2 / 3]) {
      context.moveTo(left + width * share, top)
      context.lineTo(left + width * share, top + height)
      context.moveTo(left, top + height * share)
      context.lineTo(left + width, top + height * share)
    }
    context.stroke()
    context.fillStyle = '#ffffff'
    context.strokeStyle = 'rgb(0 0 0 / 0.45)'
    for (const [, handleX, handleY] of listHandlePoints(rect)) {
      context.beginPath()
      context.arc(handleX * scale, handleY * scale, (HANDLE_SIZE / 2) * scale, 0, Math.PI * 2)
      context.fill()
      context.stroke()
    }
  }
  context.restore()
}

export function isInsideRect(rect: ScreenRect, pointer: ScreenPoint): boolean {
  return pointer.x >= rect.left && pointer.x <= rect.left + rect.width && pointer.y >= rect.top && pointer.y <= rect.top + rect.height
}

/**
 * The view's shift after zooming by `scale`: what was under `from` (seen with the shift `base`) ends under `to`.
 * The wheel and the buttons keep one point still (from = to); two fingers also carry the photo along.
 */
export function measureZoomShift(stage: { width: number, height: number }, base: { panX: number, panY: number }, from: ScreenPoint, to: ScreenPoint, scale: number): { panX: number, panY: number } {
  return {
    panX: to.x - stage.width / 2 - (from.x - stage.width / 2 - base.panX) * scale,
    panY: to.y - stage.height / 2 - (from.y - stage.height / 2 - base.panY) * scale,
  }
}

/** Where the whole turned photo is on screen: fitted in the stage inside a margin, then zoomed and shifted. */
export function fitImageRect(stage: { width: number, height: number }, oriented: { width: number, height: number }, view: { zoom: number, panX: number, panY: number }, margin: number): ScreenRect {
  const fit = Math.max(0.0001, Math.min((stage.width - 2 * margin) / oriented.width, (stage.height - 2 * margin) / oriented.height))
  const width = oriented.width * fit * view.zoom
  const height = oriented.height * fit * view.zoom
  return { left: (stage.width - width) / 2 + view.panX, top: (stage.height - height) / 2 + view.panY, width, height }
}
