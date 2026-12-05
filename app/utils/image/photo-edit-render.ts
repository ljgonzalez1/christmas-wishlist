import { turnPoint, planEditedSize, type CropRect, type EditStroke, type NormalizedPoint, type PhotoEdit, type PixelSize } from './photo-edit-geometry'
import { createCanvas, getDrawingContext } from './image-canvas'
import { ImageError } from './image-error'

/**
 * The photo editor's drawing (16.13.0): the original turned, mirrored and cropped, with the pen's strokes on top
 * (the eraser only removes strokes, never the photo: they are drawn on a layer of their own, which is needed only
 * when something was erased). The same code draws the screen and the saved picture.
 */
type Matrix = [number, number, number, number, number, number]
/** A drawable original: a decoded bitmap, or a smaller copy standing in for it on screen */
export type EditSource = CanvasImageSource & PixelSize
/** On screen the photo is drawn from a copy of at most this size (the original is used only when saving) */
const SCREEN_SIDE = 2048
/** Never smaller than this when the device cannot make the planned size (the longest side) */
const SMALLEST_OUTPUT_SIDE = 1024
const OUTPUT_SHRINK = 0.75

/**
 * The canvas transform (a, b, c, d, e, f) that draws the original (in its own pixels) turned, mirrored and cropped
 * into a destination of `destination` pixels whose top-left corner is at `offset`. `crop`: the part of the turned
 * picture shown (the whole one on screen, the edit's crop when saving).
 */
/**
 * Where the edited photo goes (16.13.1: one placement instead of five positional values): the original's size and
 * its edit, the part shown (the crop, in shares of the turned picture), and the box it fills on the canvas.
 */
export interface EditPlacement {
  original: PixelSize
  edit: PhotoEdit
  crop: CropRect
  destination: PixelSize
  offset: NormalizedPoint
}

export function buildDrawMatrix({ original: source, edit, crop, destination, offset }: EditPlacement): Matrix {
  const place = (sourceX: number, sourceY: number): NormalizedPoint => {
    const turned = turnPoint({ x: sourceX / source.width, y: sourceY / source.height }, edit)
    return { x: offset.x + ((turned.x - crop.x) / crop.width) * destination.width, y: offset.y + ((turned.y - crop.y) / crop.height) * destination.height }
  }
  const origin = place(0, 0)
  const alongX = place(source.width, 0)
  const alongY = place(0, source.height)
  return [
    (alongX.x - origin.x) / source.width, (alongX.y - origin.y) / source.width,
    (alongY.x - origin.x) / source.height, (alongY.y - origin.y) / source.height,
    origin.x, origin.y,
  ]
}

function traceStroke(context: CanvasRenderingContext2D, stroke: EditStroke, source: PixelSize): void {
  const points = stroke.points.map(point => ({ x: point.x * source.width, y: point.y * source.height }))
  const width = stroke.width * Math.max(source.width, source.height)
  context.globalCompositeOperation = stroke.kind === 'eraser' ? 'destination-out' : 'source-over'
  context.strokeStyle = stroke.color
  context.fillStyle = stroke.color
  context.lineWidth = width
  context.lineCap = 'round'
  context.lineJoin = 'round'
  const [first] = points
  if (!first) return
  if (points.length === 1) {
    context.beginPath()
    context.arc(first.x, first.y, width / 2, 0, Math.PI * 2)
    context.fill()
    return
  }
  // Smooth: through the middle of each pair of points
  context.beginPath()
  context.moveTo(first.x, first.y)
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index]!
    const next = points[index + 1]!
    context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
  }
  const last = points.at(-1)!
  context.lineTo(last.x, last.y)
  context.stroke()
}

/** Every stroke, in order (the eraser takes away what was drawn before it). */
export function drawStrokes(context: CanvasRenderingContext2D, strokes: readonly EditStroke[], source: PixelSize, matrix: Matrix): void {
  context.save()
  context.setTransform(...matrix)
  for (const stroke of strokes) traceStroke(context, stroke, source)
  context.restore()
}

/**
 * The photo (and its strokes) into `context`: `crop` of the turned picture fills `destination` at `offset`.
 * `strokeLayer`: a canvas the size of the context's, for the strokes when one of them erases.
 */
export interface EditDrawing {
  context: CanvasRenderingContext2D
  source: EditSource
  placement: EditPlacement
  /** A canvas as large as `context`'s, for strokes with an eraser (null: only pen strokes are drawn) */
  strokeLayer: HTMLCanvasElement | null
}

export function drawEditedPhoto({ context, source, placement, strokeLayer }: EditDrawing): void {
  const { original, edit } = placement
  const matrix = buildDrawMatrix(placement)
  context.save()
  context.setTransform(...matrix)
  context.drawImage(source, 0, 0, original.width, original.height)
  context.restore()
  if (!edit.strokes.length) return
  const hasEraser = edit.strokes.some(stroke => stroke.kind === 'eraser')
  if (!hasEraser || !strokeLayer) {
    drawStrokes(context, edit.strokes.filter(stroke => stroke.kind === 'pen'), original, matrix)
    return
  }
  const layer = getDrawingContext(strokeLayer)
  layer.setTransform(1, 0, 0, 1, 0, 0)
  layer.clearRect(0, 0, strokeLayer.width, strokeLayer.height)
  drawStrokes(layer, edit.strokes, original, matrix)
  context.drawImage(strokeLayer, 0, 0)
}

/** Whether this device can really make `count` canvases this large at once (phones give empty ones past their limit). */
function canMakeCanvases(size: PixelSize, count: number): boolean {
  const canvases: HTMLCanvasElement[] = []
  try {
    for (let index = 0; index < count; index++) {
      const canvas = createCanvas(size.width, size.height)
      canvases.push(canvas)
      const context = canvas.getContext('2d')
      if (!context) return false
      context.fillStyle = '#000'
      context.fillRect(size.width - 1, size.height - 1, 1, 1)
      if (context.getImageData(size.width - 1, size.height - 1, 1, 1).data[3] !== 255) return false
    }
    return true
  }
  catch {
    return false
  }
  finally {
    for (const canvas of canvases) {
      canvas.width = 0
      canvas.height = 0
    }
  }
}

/** The planned size, made smaller until the device can draw it (with a second canvas when strokes need a layer). */
function findDrawableSize(planned: PixelSize, needsLayer: boolean): PixelSize {
  const count = needsLayer ? 2 : 1
  let size = planned
  while (Math.max(size.width, size.height) > SMALLEST_OUTPUT_SIDE) {
    if (canMakeCanvases(size, count)) return size
    size = { width: Math.round(size.width * OUTPUT_SHRINK), height: Math.round(size.height * OUTPUT_SHRINK) }
  }
  if (canMakeCanvases(size, count)) return size
  throw new ImageError('image.noCanvas')
}

/**
 * The edited picture, its longest side `targetSide` (8192 for an edited photo) or as close as the device allows:
 * the original enlarged, turned, mirrored, cropped and drawn on at that size, so the strokes stay sharp.
 */
export function renderEditedPhoto(source: EditSource, edit: PhotoEdit, targetSide: number): HTMLCanvasElement {
  const original = { width: source.width, height: source.height }
  const needsLayer = edit.strokes.some(stroke => stroke.kind === 'eraser')
  const size = findDrawableSize(planEditedSize(original, edit, targetSide), needsLayer)
  const canvas = createCanvas(size.width, size.height)
  const layer = needsLayer ? createCanvas(size.width, size.height) : null
  try {
    drawEditedPhoto({ context: getDrawingContext(canvas), source, placement: { original, edit, crop: edit.crop, destination: size, offset: { x: 0, y: 0 } }, strokeLayer: layer })
  }
  finally {
    if (layer) {
      layer.width = 0
      layer.height = 0
    }
  }
  return canvas
}

/** What the editor draws on screen: the original, or a smaller copy of it (much faster on phones). */
export function makeScreenCopy(bitmap: ImageBitmap): EditSource {
  const scale = Math.min(1, SCREEN_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1) return bitmap
  const copy = createCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale))
  getDrawingContext(copy).drawImage(bitmap, 0, 0, copy.width, copy.height)
  return copy
}
