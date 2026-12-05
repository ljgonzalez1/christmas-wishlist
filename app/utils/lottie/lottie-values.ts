import { createCubicEasing } from './lottie-easing'
import type { AnimatableProperty, BezierShape, EasingHandle, Keyframe } from './lottie-format'

function readFirst(handleValue: number | number[] | undefined, fallback: number): number {
  return Array.isArray(handleValue) ? (handleValue[0] ?? fallback) : (handleValue ?? fallback)
}

function isBezierShape(value: unknown): value is BezierShape {
  return !!value && typeof value === 'object' && 'v' in value
}

function interpolateValue<TValue>(start: TValue, end: TValue, progress: number): TValue {
  if (typeof start === 'number' && typeof end === 'number') return (start + (end - start) * progress) as TValue
  if (Array.isArray(start) && Array.isArray(end)) {
    return start.map((item: unknown, index: number) => interpolateValue(item, end[index] ?? item, progress)) as TValue
  }
  if (isBezierShape(start) && isBezierShape(end)) {
    const shape: BezierShape = {
      c: start.c,
      i: interpolateValue(start.i, end.i, progress),
      o: interpolateValue(start.o, end.o, progress),
      v: interpolateValue(start.v, end.v, progress),
    }
    return shape as TValue
  }
  return start
}

/** Keyframes store scalars and paths as one-element arrays ([5], [{ i, o, v, c }]). */
function unwrapKeyframeValue<TValue>(value: TValue | undefined, fallback: TValue): TValue {
  const isWrapped = Array.isArray(value) && value.length === 1 && (typeof value[0] === 'object' || typeof fallback === 'number')
  return (isWrapped ? value[0] : value) as TValue
}

function applyEasing(progress: number, outHandle: EasingHandle | undefined, inHandle: EasingHandle | undefined): number {
  if (!outHandle || !inHandle) return progress
  const easing = createCubicEasing(readFirst(outHandle.x, 0), readFirst(outHandle.y, 0), readFirst(inHandle.x, 1), readFirst(inHandle.y, 1))
  return easing(progress)
}

function readBetweenKeyframes<TValue>(current: Keyframe<TValue>, next: Keyframe<TValue>, frame: number, fallback: TValue): TValue {
  const start = unwrapKeyframeValue(current.s, fallback)
  if (current.h) return start
  const end = unwrapKeyframeValue(current.e ?? next.s, fallback)
  const span = next.t - current.t || 1
  return interpolateValue(start, end, applyEasing((frame - current.t) / span, current.o, current.i))
}

/** Value of an animatable property at a frame (Bodymovin 5: start values in `s`, the end in the next keyframe). */
export function readValueAt<TValue>(property: AnimatableProperty<TValue> | undefined, frame: number, fallback: TValue): TValue {
  if (!property) return fallback
  if (!property.a) return property.k as TValue
  const keyframes = property.k as Keyframe<TValue>[]
  const firstKeyframe = keyframes[0]
  if (!firstKeyframe) return fallback
  if (frame <= firstKeyframe.t) return unwrapKeyframeValue(firstKeyframe.s, fallback)
  for (let index = 0; index < keyframes.length - 1; index++) {
    const next = keyframes[index + 1]!
    if (frame < next.t) return readBetweenKeyframes(keyframes[index]!, next, frame, fallback)
  }
  const lastKeyframe = keyframes[keyframes.length - 1]!
  return unwrapKeyframeValue(lastKeyframe.s ?? keyframes[keyframes.length - 2]?.e, fallback)
}

export function isAnimated(property: AnimatableProperty<unknown> | undefined): boolean {
  return !!property && property.a === 1
}
