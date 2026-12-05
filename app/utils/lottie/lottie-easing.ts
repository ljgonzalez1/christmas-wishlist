import { TUNING } from '#shared/config/tuning'

type EasingFunction = (progress: number) => number

const NEWTON_ITERATIONS = TUNING.appUtilsLottieLottieEasing.NEWTON_ITERATIONS
const BISECTION_ITERATIONS = TUNING.appUtilsLottieLottieEasing.BISECTION_ITERATIONS
const PRECISION = 1e-5
const MIN_SLOPE = 1e-6
const easingCache = new Map<string, EasingFunction>()

interface CubicCoefficients {
  cubic: number
  quadratic: number
  linear: number
}

function computeCoefficients(firstControl: number, secondControl: number): CubicCoefficients {
  const linear = 3 * firstControl
  const quadratic = 3 * (secondControl - firstControl) - linear
  return { cubic: 1 - linear - quadratic, quadratic, linear }
}

function sampleCurve(curve: CubicCoefficients, parameter: number): number {
  return ((curve.cubic * parameter + curve.quadratic) * parameter + curve.linear) * parameter
}

function sampleSlope(curve: CubicCoefficients, parameter: number): number {
  return (3 * curve.cubic * parameter + 2 * curve.quadratic) * parameter + curve.linear
}

/** The curve parameter whose x is `target`: Newton's method, bisection when the slope is too flat. */
function solveParameter(curve: CubicCoefficients, target: number): number {
  let parameter = target
  for (let iteration = 0; iteration < NEWTON_ITERATIONS; iteration++) {
    const difference = sampleCurve(curve, parameter) - target
    if (Math.abs(difference) < PRECISION) return parameter
    const slope = sampleSlope(curve, parameter)
    if (Math.abs(slope) < MIN_SLOPE) break
    parameter -= difference / slope
  }
  let lower = 0
  let upper = 1
  parameter = target
  for (let iteration = 0; iteration < BISECTION_ITERATIONS; iteration++) {
    const sample = sampleCurve(curve, parameter)
    if (Math.abs(sample - target) < PRECISION) break
    if (sample < target) lower = parameter
    else upper = parameter
    parameter = (lower + upper) / 2
  }
  return parameter
}

/** Cubic-bezier easing (the same maths as CSS cubic-bezier), cached per control points. */
export function createCubicEasing(x1: number, y1: number, x2: number, y2: number): EasingFunction {
  const cacheKey = `${x1},${y1},${x2},${y2}`
  const cached = easingCache.get(cacheKey)
  if (cached) return cached
  const horizontal = computeCoefficients(x1, x2)
  const vertical = computeCoefficients(y1, y2)
  const applyEasing: EasingFunction = (progress) => {
    if (progress <= 0) return 0
    if (progress >= 1) return 1
    return sampleCurve(vertical, solveParameter(horizontal, progress))
  }
  easingCache.set(cacheKey, applyEasing)
  return applyEasing
}
