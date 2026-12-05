/**
 * The photo editor's geometry (16.13.0), without the browser. An edit keeps the original untouched and describes:
 *   - its orientation: a mirror (left ↔ right of the original) and then quarter turns clockwise;
 *   - the crop: a rectangle of the turned picture, in shares of its width and height (0…1);
 *   - the strokes of the pen and the eraser, as points of the ORIGINAL (shares of its width and height), so they stay
 *     on the same spot of the picture whatever is turned, mirrored or cropped afterwards; a stroke's width is a share
 *     of the original's longest side.
 * "Turned" = the picture as it is seen. Turning or mirroring what is seen moves the crop with the picture.
 */
export type QuarterTurns = 0 | 1 | 2 | 3

export interface NormalizedPoint {
  x: number
  y: number
}

export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export interface PixelSize {
  width: number
  height: number
}

export interface EditStroke {
  kind: 'pen' | 'eraser'
  color: string
  width: number
  points: NormalizedPoint[]
}

export interface PhotoEdit {
  quarterTurns: QuarterTurns
  isMirrored: boolean
  crop: CropRect
  strokes: EditStroke[]
}

/** Which part of the crop is being dragged: a corner, a side, or the whole rectangle */
export type CropHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move'

export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 }
/** The crop never gets narrower or shorter than this share of the picture */
export const MIN_CROP_SHARE = 0.05

export function createPhotoEdit(): PhotoEdit {
  return { quarterTurns: 0, isMirrored: false, crop: { ...FULL_CROP }, strokes: [] }
}

export function isPristineEdit(edit: PhotoEdit): boolean {
  const { crop } = edit
  return edit.quarterTurns === 0 && !edit.isMirrored && !edit.strokes.length && crop.x === 0 && crop.y === 0 && crop.width === 1 && crop.height === 1
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

/** A point of the original → the same point of the turned picture. */
export function turnPoint(point: NormalizedPoint, edit: Pick<PhotoEdit, 'quarterTurns' | 'isMirrored'>): NormalizedPoint {
  const mirroredX = edit.isMirrored ? 1 - point.x : point.x
  if (edit.quarterTurns === 1) return { x: 1 - point.y, y: mirroredX }
  if (edit.quarterTurns === 2) return { x: 1 - mirroredX, y: 1 - point.y }
  if (edit.quarterTurns === 3) return { x: point.y, y: 1 - mirroredX }
  return { x: mirroredX, y: point.y }
}

/** A point of the turned picture → the same point of the original. */
export function restorePoint(point: NormalizedPoint, edit: Pick<PhotoEdit, 'quarterTurns' | 'isMirrored'>): NormalizedPoint {
  let mirroredX = point.x
  let originalY = point.y
  if (edit.quarterTurns === 1) [mirroredX, originalY] = [point.y, 1 - point.x]
  else if (edit.quarterTurns === 2) [mirroredX, originalY] = [1 - point.x, 1 - point.y]
  else if (edit.quarterTurns === 3) [mirroredX, originalY] = [1 - point.y, point.x]
  return { x: edit.isMirrored ? 1 - mirroredX : mirroredX, y: originalY }
}

export function readOrientedSize(size: PixelSize, edit: Pick<PhotoEdit, 'quarterTurns'>): PixelSize {
  return edit.quarterTurns % 2 === 1 ? { width: size.height, height: size.width } : { width: size.width, height: size.height }
}

/** What is seen turns a quarter clockwise (1) or counter-clockwise (−1); the crop turns with the picture. */
export function rotateEdit(edit: PhotoEdit, direction: 1 | -1): PhotoEdit {
  const { x: left, y: top, width, height } = edit.crop
  const crop = direction === 1 ? { x: 1 - (top + height), y: left, width: height, height: width } : { x: top, y: 1 - (left + width), width: height, height: width }
  return { ...edit, quarterTurns: ((edit.quarterTurns + direction + 4) % 4) as QuarterTurns, crop }
}

/** What is seen is mirrored left ↔ right (the crop is mirrored with it). */
export function flipEdit(edit: PhotoEdit): PhotoEdit {
  const crop = { ...edit.crop, x: 1 - (edit.crop.x + edit.crop.width) }
  return { ...edit, isMirrored: !edit.isMirrored, quarterTurns: ((4 - edit.quarterTurns) % 4) as QuarterTurns, crop }
}

/** The largest centered crop with this shape (`ratio`: width / height in pixels; null = the whole picture). */
export function fitCropToRatio(ratio: number | null, oriented: PixelSize): CropRect {
  if (!ratio) return { ...FULL_CROP }
  const shareRatio = ratio / (oriented.width / oriented.height)
  const width = shareRatio >= 1 ? 1 : shareRatio
  const height = shareRatio >= 1 ? 1 / shareRatio : 1
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height }
}

function moveFreeEdges(start: CropRect, handle: CropHandle, delta: NormalizedPoint): CropRect {
  let left = start.x
  let top = start.y
  let right = start.x + start.width
  let bottom = start.y + start.height
  if (handle.includes('w')) left = clamp(left + delta.x, 0, right - MIN_CROP_SHARE)
  if (handle.includes('e')) right = clamp(right + delta.x, left + MIN_CROP_SHARE, 1)
  if (handle.includes('n')) top = clamp(top + delta.y, 0, bottom - MIN_CROP_SHARE)
  if (handle.includes('s')) bottom = clamp(bottom + delta.y, top + MIN_CROP_SHARE, 1)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** A side dragged with a fixed shape: the other dimension follows, centered on the crop's middle. */
function moveSideWithRatio(start: CropRect, handle: 'n' | 's' | 'e' | 'w', delta: NormalizedPoint, shareRatio: number): CropRect {
  const isVertical = handle === 'n' || handle === 's'
  const sign = handle === 'n' || handle === 'w' ? -1 : 1
  const centerX = start.x + start.width / 2
  const centerY = start.y + start.height / 2
  if (isVertical) {
    const room = sign === 1 ? 1 - start.y : start.y + start.height
    const height = clamp(start.height + sign * delta.y, MIN_CROP_SHARE, Math.min(room, 1 / shareRatio))
    const width = height * shareRatio
    const top = sign === 1 ? start.y : start.y + start.height - height
    return { x: clamp(centerX - width / 2, 0, 1 - width), y: top, width, height }
  }
  const room = sign === 1 ? 1 - start.x : start.x + start.width
  const width = clamp(start.width + sign * delta.x, MIN_CROP_SHARE, Math.min(room, shareRatio))
  const height = width / shareRatio
  const left = sign === 1 ? start.x : start.x + start.width - width
  return { x: left, y: clamp(centerY - height / 2, 0, 1 - height), width, height }
}

/** A corner dragged with a fixed shape: the opposite corner stays, the size follows the larger movement. */
function moveCornerWithRatio(start: CropRect, handle: 'ne' | 'nw' | 'se' | 'sw', delta: NormalizedPoint, shareRatio: number): CropRect {
  const towardsEast = handle.includes('e')
  const towardsSouth = handle.includes('s')
  const anchorX = towardsEast ? start.x : start.x + start.width
  const anchorY = towardsSouth ? start.y : start.y + start.height
  const proposedWidth = start.width + (towardsEast ? delta.x : -delta.x)
  const proposedHeight = start.height + (towardsSouth ? delta.y : -delta.y)
  const roomX = towardsEast ? 1 - anchorX : anchorX
  const roomY = towardsSouth ? 1 - anchorY : anchorY
  const wanted = Math.max(proposedWidth, proposedHeight * shareRatio)
  const width = clamp(wanted, Math.max(MIN_CROP_SHARE, MIN_CROP_SHARE * shareRatio), Math.min(roomX, roomY * shareRatio))
  const height = width / shareRatio
  return { x: towardsEast ? anchorX : anchorX - width, y: towardsSouth ? anchorY : anchorY - height, width, height }
}

/**
 * The crop after dragging one of its handles by `delta` (shares of the turned picture) from where it started.
 * `ratio`: a fixed shape (width / height in pixels) or null; `oriented`: the turned picture's size in pixels.
 */
export function moveCrop(start: CropRect, handle: CropHandle, delta: NormalizedPoint, ratio: number | null, oriented: PixelSize): CropRect {
  if (handle === 'move') return { ...start, x: clamp(start.x + delta.x, 0, 1 - start.width), y: clamp(start.y + delta.y, 0, 1 - start.height) }
  if (!ratio) return moveFreeEdges(start, handle, delta)
  const shareRatio = ratio / (oriented.width / oriented.height)
  if (handle === 'n' || handle === 's' || handle === 'e' || handle === 'w') return moveSideWithRatio(start, handle, delta, shareRatio)
  return moveCornerWithRatio(start, handle, delta, shareRatio)
}

/** The crop in pixels of the turned original (what the server is told was framed). */
export function measureCropPixels(source: PixelSize, edit: PhotoEdit): { left: number, top: number, width: number, height: number } {
  const oriented = readOrientedSize(source, edit)
  const across = measureSpan(edit.crop.x, edit.crop.width, oriented.width)
  const down = measureSpan(edit.crop.y, edit.crop.height, oriented.height)
  return { left: across.start, top: down.start, width: across.length, height: down.length }
}

/**
 * 16.13.1: both edges are rounded and the length derived from them, inside the picture (rounding the start and the
 * length apart could end one pixel past the edge: 0.5 + 0.5 of 4001 px gave 2001 + 2001).
 */
function measureSpan(startShare: number, lengthShare: number, total: number): { start: number, length: number } {
  const end = Math.min(total, Math.max(1, Math.round((startShare + lengthShare) * total)))
  const start = Math.min(end - 1, Math.max(0, Math.round(startShare * total)))
  return { start, length: end - start }
}

/** The edited picture's size: the crop, enlarged (or reduced) so its longest side is `targetSide`. */
export function planEditedSize(source: PixelSize, edit: PhotoEdit, targetSide: number): PixelSize {
  const crop = measureCropPixels(source, edit)
  const scale = targetSide / Math.max(crop.width, crop.height)
  return { width: Math.max(1, Math.round(crop.width * scale)), height: Math.max(1, Math.round(crop.height * scale)) }
}
