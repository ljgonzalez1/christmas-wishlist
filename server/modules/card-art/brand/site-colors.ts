import { isNeutral, normalizeColor } from '../card-colors'

/**
 * The site's own colors: what it declares (theme color, tile color, manifest colors) first, then the colors its
 * styles use most, brand-named custom properties (--primary, --brand…) counting extra. Greys, black and white are
 * left out (they say nothing about a brand).
 */
const COLOR_PATTERN = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]{5,40}\)|hsla?\([^)]{5,40}\)/gi
const BRAND_PROPERTY = /--[\w-]*(?:primary|brand|main|accent|theme|corporate)[\w-]*\s*:\s*([^;}{]+)/gi
const BRAND_PROPERTY_WEIGHT = 25
const DECLARED_WEIGHT = 1000
const MAX_PALETTE = 4

function countColors(css: string, tally: Map<string, number>): void {
  for (const match of css.matchAll(COLOR_PATTERN)) {
    const color = normalizeColor(match[0])
    if (color && !isNeutral(color)) tally.set(color, (tally.get(color) ?? 0) + 1)
  }
  for (const match of css.matchAll(BRAND_PROPERTY)) {
    const color = normalizeColor(match[1]!.trim())
    if (color && !isNeutral(color)) tally.set(color, (tally.get(color) ?? 0) + BRAND_PROPERTY_WEIGHT)
  }
}

export function collectSiteColors(declared: readonly (string | null | undefined)[], stylesheets: readonly string[]): string[] {
  const tally = new Map<string, number>()
  declared.forEach((value, index) => {
    const color = normalizeColor(value)
    if (color && !isNeutral(color)) tally.set(color, (tally.get(color) ?? 0) + DECLARED_WEIGHT - index)
  })
  for (const css of stylesheets) countColors(css, tally)
  return [...tally.entries()].sort((left, right) => right[1] - left[1]).map(([color]) => color).slice(0, MAX_PALETTE)
}
