import { converter, formatHex, type Oklab } from 'culori'
import { averageColors, isNeutral } from './card-colors'

/**
 * The color a logo is seen as: the average of its largest group of similar colors (k-means in OKLab), not of every
 * pixel at once (yellow, navy and white averaged together make beige). Grey, white or black groups count only when
 * the logo has nothing else; a logo of one color gives that color. A logo of many colors, none of them dominant
 * (stripes of six colors), says so: the card then takes the site's main color.
 */
export interface LogoColors {
  color: string
  isMulticolor: boolean
}

interface Sample {
  color: string
  weight: number
}

interface Point {
  lab: Oklab
  weight: number
}

const toOklab = converter('oklab')
const GROUPS = 6
/** Below this share of the colored pixels, the largest group is not "the" color: the logo is multicolored */
const DOMINANT_SHARE = 0.4
const ROUNDS = 10

function measureDistance(left: Oklab, right: Oklab): number {
  return (left.l - right.l) ** 2 + (left.a - right.a) ** 2 + (left.b - right.b) ** 2
}

/** Starting centers spread over the lightness range (deterministic: the same logo always gives the same color). */
function pickStartCenters(points: readonly Point[]): Oklab[] {
  const sorted = [...points].sort((left, right) => left.lab.l - right.lab.l)
  return Array.from({ length: Math.min(GROUPS, sorted.length) }, (_unused, index) => sorted[Math.floor((index + 0.5) * sorted.length / GROUPS)]!.lab)
}

function assignGroups(points: readonly Point[], centers: readonly Oklab[]): number[] {
  return points.map((point) => {
    let best = 0
    centers.forEach((center, index) => {
      if (measureDistance(point.lab, center) < measureDistance(point.lab, centers[best]!)) best = index
    })
    return best
  })
}

function moveCenters(points: readonly Point[], groups: readonly number[], centers: readonly Oklab[]): Oklab[] {
  return centers.map((center, index) => {
    const members = points.filter((_point, pointIndex) => groups[pointIndex] === index)
    const total = members.reduce((sum, member) => sum + member.weight, 0)
    if (!total) return center
    const computeMean = (key: 'l' | 'a' | 'b'): number => members.reduce((sum, member) => sum + member.lab[key] * member.weight, 0) / total
    return { mode: 'oklab', l: computeMean('l'), a: computeMean('a'), b: computeMean('b') }
  })
}

export function describeLogoColors(samples: readonly Sample[]): LogoColors | null {
  const points = samples.flatMap((sample) => {
    const lab = toOklab(sample.color)
    return lab && sample.weight > 0 ? [{ lab, weight: sample.weight }] : []
  })
  if (!points.length) return null
  let centers = pickStartCenters(points)
  let groups = assignGroups(points, centers)
  for (let round = 0; round < ROUNDS; round++) {
    centers = moveCenters(points, groups, centers)
    groups = assignGroups(points, centers)
  }
  const ranked = centers
    .map((center, index) => ({ color: formatHex(center) ?? '#000000', weight: points.reduce((sum, point, pointIndex) => sum + (groups[pointIndex] === index ? point.weight : 0), 0) }))
    .filter(group => group.weight > 0)
    .sort((left, right) => right.weight - left.weight)
  const colorful = ranked.filter(group => !isNeutral(group.color))
  const colorfulWeight = colorful.reduce((sum, group) => sum + group.weight, 0)
  const top = colorful[0]
  if (top) return { color: top.color, isMulticolor: colorful.length >= 3 && top.weight / colorfulWeight < DOMINANT_SHARE }
  const fallback = ranked[0]?.color ?? averageColors(samples)
  return fallback ? { color: fallback, isMulticolor: false } : null
}
