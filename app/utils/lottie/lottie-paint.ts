import { TUNING } from '#shared/config/tuning'
import type { FillItem, StrokeItem, TrimItem } from './lottie-format'
import { formatColor, roundCoordinate } from './lottie-geometry'
import { type SceneTimeline, writeOptionalAttribute } from './lottie-svg'
import { isAnimated, readValueAt } from './lottie-values'

const LINE_CAPS = ['butt', 'butt', 'round', 'square']
const LINE_JOINS = ['miter', 'miter', 'round', 'bevel']
const DEFAULT_CAP_OR_JOIN = TUNING.appUtilsLottieLottiePaint.DEFAULT_CAP_OR_JOIN
/** pathLength normalises every path to 100 units: dash = visible part, offset = start */
const NORMALISED_LENGTH = TUNING.appUtilsLottieLottiePaint.NORMALISED_LENGTH
const EVEN_ODD_RULE = TUNING.appUtilsLottieLottiePaint.EVEN_ODD_RULE

function readOpacity(item: FillItem | StrokeItem, frame: number): string {
  return String(roundCoordinate(readValueAt(item.o, frame, 100) / 100))
}

export function paintFill(path: SVGElement, fill: FillItem, timeline: SceneTimeline): void {
  path.setAttribute('stroke', 'none')
  if (fill.r === EVEN_ODD_RULE) path.setAttribute('fill-rule', 'evenodd')
  timeline.follow((frame) => {
    path.setAttribute('fill', formatColor(readValueAt(fill.c, frame, [0, 0, 0])))
    path.setAttribute('fill-opacity', readOpacity(fill, frame))
  }, isAnimated(fill.c) || isAnimated(fill.o))
}

function applyTrim(path: SVGElement, stroke: StrokeItem, trim: TrimItem, frame: number): void {
  const trimStart = readValueAt(trim.s, frame, 0)
  const trimEnd = readValueAt(trim.e, frame, 100)
  const offset = ((readValueAt(trim.o, frame, 0) % 360) / 360) * NORMALISED_LENGTH
  const start = Math.min(trimStart, trimEnd)
  const visibleLength = Math.max(0, Math.max(trimStart, trimEnd) - start)
  if (visibleLength <= 0.01) {
    path.setAttribute('stroke-opacity', '0')
    return
  }
  path.setAttribute('stroke-opacity', readOpacity(stroke, frame))
  const isWhole = visibleLength >= NORMALISED_LENGTH - 0.01
  writeOptionalAttribute(path, 'stroke-dasharray', isWhole ? null : `${roundCoordinate(visibleLength)} ${roundCoordinate(NORMALISED_LENGTH - visibleLength + 0.01)}`)
  writeOptionalAttribute(path, 'stroke-dashoffset', isWhole ? null : String(roundCoordinate(-(start + offset))))
}

export function paintStroke(path: SVGElement, stroke: StrokeItem, trim: TrimItem | undefined, timeline: SceneTimeline): void {
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke-linecap', LINE_CAPS[stroke.lc ?? DEFAULT_CAP_OR_JOIN] ?? 'round')
  path.setAttribute('stroke-linejoin', LINE_JOINS[stroke.lj ?? DEFAULT_CAP_OR_JOIN] ?? 'round')
  timeline.follow((frame) => {
    path.setAttribute('stroke', formatColor(readValueAt(stroke.c, frame, [0, 0, 0])))
    path.setAttribute('stroke-opacity', readOpacity(stroke, frame))
    path.setAttribute('stroke-width', String(roundCoordinate(readValueAt(stroke.w, frame, 1))))
  }, isAnimated(stroke.c) || isAnimated(stroke.o) || isAnimated(stroke.w))
  if (!trim) return
  path.setAttribute('pathLength', String(NORMALISED_LENGTH))
  timeline.follow(frame => applyTrim(path, stroke, trim, frame), true)
}
