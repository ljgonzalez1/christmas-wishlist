import type { GeometryItem, GroupTransformItem, ShapeItem, TrimItem } from './lottie-format'
import { buildBezierPath, buildEllipsePath, buildRectanglePath, buildStarPath, buildTransformAttribute, computeOpacityAttribute } from './lottie-geometry'
import { paintFill, paintStroke } from './lottie-paint'
import { createSvgElement, type SceneTimeline, writeOptionalAttribute } from './lottie-svg'
import { isAnimated, readValueAt } from './lottie-values'

const GEOMETRY_TYPES: ReadonlySet<string> = new Set(['rc', 'el', 'sr', 'sh'])

function isGeometry(item: ShapeItem): item is GeometryItem {
  return !item.hd && GEOMETRY_TYPES.has(item.ty)
}

function buildGeometryPath(item: GeometryItem, frame: number): string {
  if (item.ty === 'rc') return buildRectanglePath(readValueAt(item.p, frame, [0, 0]), readValueAt(item.s, frame, [0, 0]), readValueAt(item.r, frame, 0))
  if (item.ty === 'el') return buildEllipsePath(readValueAt(item.p, frame, [0, 0]), readValueAt(item.s, frame, [0, 0]))
  if (item.ty === 'sh') return buildBezierPath(readValueAt(item.ks, frame, { i: [], o: [], v: [], c: false }))
  return buildStarPath({
    kind: item.sy,
    center: readValueAt(item.p, frame, [0, 0]),
    points: readValueAt(item.pt, frame, 5),
    rotationDegrees: readValueAt(item.r, frame, 0),
    outerRadius: readValueAt(item.or, frame, 10),
    innerRadius: readValueAt(item.ir, frame, 5),
  })
}

function isGeometryAnimated(item: GeometryItem): boolean {
  if (item.ty === 'rc') return isAnimated(item.p) || isAnimated(item.s) || isAnimated(item.r)
  if (item.ty === 'el') return isAnimated(item.p) || isAnimated(item.s)
  if (item.ty === 'sh') return isAnimated(item.ks)
  return [item.p, item.pt, item.r, item.or, item.ir].some(property => isAnimated(property))
}

function applyGroupTransform(group: SVGElement, transform: GroupTransformItem, timeline: SceneTimeline): void {
  const animated = [transform.a, transform.p, transform.s, transform.r, transform.o].some(property => isAnimated(property))
  timeline.follow((frame) => {
    group.setAttribute('transform', buildTransformAttribute(transform, frame))
    writeOptionalAttribute(group, 'opacity', computeOpacityAttribute(readValueAt(transform.o, frame, 100)))
  }, animated)
}

/**
 * Builds the SVG of one Lottie group level. Fills and strokes paint the group's geometry; the first item of a
 * Lottie group is drawn on top, so items are appended in reverse order.
 */
export function buildShapeGroup(items: ShapeItem[], parent: SVGElement, timeline: SceneTimeline): void {
  const geometry = items.filter(isGeometry)
  const trim = items.find((item): item is TrimItem => !item.hd && item.ty === 'tm')
  const transform = items.find((item): item is GroupTransformItem => item.ty === 'tr')
  const group = createSvgElement('g')
  parent.appendChild(group)
  if (transform) applyGroupTransform(group, transform, timeline)
  const geometryAnimated = geometry.some(isGeometryAnimated)
  for (const item of [...items].reverse()) {
    if (item.hd) continue
    if (item.ty === 'gr') buildShapeGroup(item.it, group, timeline)
    if (item.ty !== 'fl' && item.ty !== 'st') continue
    const path = createSvgElement('path')
    group.appendChild(path)
    timeline.follow(frame => path.setAttribute('d', geometry.map(shape => buildGeometryPath(shape, frame)).join('') || 'M0,0'), geometryAnimated)
    if (item.ty === 'fl') paintFill(path, item, timeline)
    else paintStroke(path, item, trim, timeline)
  }
}
