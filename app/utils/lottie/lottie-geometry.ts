import { TUNING } from '#shared/config/tuning'
import type { BezierShape, LayerTransform, Vector } from './lottie-format'
import { readValueAt } from './lottie-values'

const MIN_SCALE = TUNING.appUtilsLottieLottieGeometry.MIN_SCALE

/** Two decimals: enough precision, much smaller SVG attributes. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100
}

function formatPoint(point: Vector): string {
  return `${roundCoordinate(point[0] ?? 0)},${roundCoordinate(point[1] ?? 0)}`
}

function formatOffsetPoint(point: Vector, offset: Vector | undefined): string {
  return formatPoint([(point[0] ?? 0) + (offset?.[0] ?? 0), (point[1] ?? 0) + (offset?.[1] ?? 0)])
}

function buildCurveSegment(shape: BezierShape, fromIndex: number, toIndex: number): string {
  const start = shape.v[fromIndex]!
  const end = shape.v[toIndex]!
  return `C${formatOffsetPoint(start, shape.o[fromIndex])} ${formatOffsetPoint(end, shape.i[toIndex])} ${formatPoint(end)}`
}

export function buildBezierPath(shape: BezierShape): string {
  const firstVertex = shape?.v?.[0]
  if (!firstVertex) return ''
  const vertexCount = shape.v.length
  let path = `M${formatPoint(firstVertex)}`
  for (let index = 0; index < vertexCount - 1; index++) path += buildCurveSegment(shape, index, index + 1)
  if (shape.c) path += `${buildCurveSegment(shape, vertexCount - 1, 0)}Z`
  return path
}

export function buildRectanglePath(center: Vector, size: Vector, cornerRadius: number): string {
  const halfWidth = (size[0] ?? 0) / 2
  const halfHeight = (size[1] ?? 0) / 2
  const left = (center[0] ?? 0) - halfWidth
  const top = (center[1] ?? 0) - halfHeight
  const right = (center[0] ?? 0) + halfWidth
  const bottom = (center[1] ?? 0) + halfHeight
  const radius = Math.max(0, Math.min(cornerRadius, halfWidth, halfHeight))
  const formatCorner = (horizontal: number, vertical: number) => formatPoint([horizontal, vertical])
  if (!radius) return `M${formatCorner(right, top)}H${roundCoordinate(left)}V${roundCoordinate(bottom)}H${roundCoordinate(right)}Z`
  const arc = `A${roundCoordinate(radius)},${roundCoordinate(radius)} 0 0 0`
  return `M${formatCorner(right - radius, top)}H${roundCoordinate(left + radius)}${arc} ${formatCorner(left, top + radius)}`
    + `V${roundCoordinate(bottom - radius)}${arc} ${formatCorner(left + radius, bottom)}`
    + `H${roundCoordinate(right - radius)}${arc} ${formatCorner(right, bottom - radius)}`
    + `V${roundCoordinate(top + radius)}${arc} ${formatCorner(right - radius, top)}Z`
}

/** Starts at the top and goes clockwise, as Lottie does, so trim paths match. */
export function buildEllipsePath(center: Vector, size: Vector): string {
  const radiusX = roundCoordinate(Math.max(0, (size[0] ?? 0) / 2))
  const radiusY = roundCoordinate(Math.max(0, (size[1] ?? 0) / 2))
  const centerX = roundCoordinate(center[0] ?? 0)
  const top = roundCoordinate((center[1] ?? 0) - radiusY)
  const bottom = roundCoordinate((center[1] ?? 0) + radiusY)
  return `M${centerX},${top}A${radiusX},${radiusY} 0 1 1 ${centerX},${bottom}A${radiusX},${radiusY} 0 1 1 ${centerX},${top}Z`
}

export interface StarGeometry {
  /** 1 = star (alternating radii), 2 = polygon */
  kind: 1 | 2
  center: Vector
  points: number
  rotationDegrees: number
  outerRadius: number
  innerRadius: number
}

export function buildStarPath(star: StarGeometry): string {
  const pointCount = Math.max(3, Math.round(star.points))
  const vertexCount = star.kind === 1 ? pointCount * 2 : pointCount
  const step = (Math.PI * 2) / vertexCount
  let path = ''
  for (let index = 0; index < vertexCount; index++) {
    const radius = star.kind === 1 && index % 2 === 1 ? star.innerRadius : star.outerRadius
    const angle = (star.rotationDegrees * Math.PI) / 180 + index * step - Math.PI / 2
    const vertex = [(star.center[0] ?? 0) + radius * Math.cos(angle), (star.center[1] ?? 0) + radius * Math.sin(angle)]
    path += `${index ? 'L' : 'M'}${formatPoint(vertex)}`
  }
  return `${path}Z`
}

/** Lottie colours are 0–1 per channel. */
export function formatColor(channels: Vector): string {
  const convertToByte = (channel: number) => Math.round(Math.max(0, Math.min(1, channel)) * 255)
  return `rgb(${convertToByte(channels[0] ?? 0)},${convertToByte(channels[1] ?? 0)},${convertToByte(channels[2] ?? 0)})`
}

export function buildTransformAttribute(transform: LayerTransform, frame: number): string {
  const anchor = readValueAt(transform.a, frame, [0, 0, 0])
  const position = readValueAt(transform.p, frame, [0, 0, 0])
  const scale = readValueAt(transform.s, frame, [100, 100, 100])
  const rotation = readValueAt(transform.r, frame, 0)
  const scaleX = roundCoordinate((scale[0] ?? 100) / 100) || MIN_SCALE
  const scaleY = roundCoordinate((scale[1] ?? 100) / 100) || MIN_SCALE
  return `translate(${formatPoint(position)}) rotate(${roundCoordinate(rotation)}) scale(${scaleX},${scaleY}) translate(${formatPoint([-(anchor[0] ?? 0), -(anchor[1] ?? 0)])})`
}

/** Opacity attribute value, or null when fully opaque (the attribute is then removed). */
export function computeOpacityAttribute(opacityPercent: number): string | null {
  return opacityPercent < 100 ? String(roundCoordinate(opacityPercent / 100)) : null
}
