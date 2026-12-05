import { converter, formatHex, parse, wcagContrast, wcagLuminance, type Oklch } from 'culori'

/** Colors of the card (hex "#rrggbb"): picked by contrast, averaged perceptually (OKLab/OKLCH). */
const toOklch = converter('oklch')
const toOklab = converter('oklab')

export const LIGHT_INK = '#fff7ea'
export const DARK_INK = '#1b1424'
const PURE_WHITE = '#ffffff'
const PURE_BLACK = '#000000'

/** A CSS color ("#abc", "rgb(…)", "teal"…) as "#rrggbb", or null when it is not one. */
export function normalizeColor(value: string | null | undefined): string | null {
  if (!value) return null
  const color = parse(value.trim())
  return color && (color.alpha ?? 1) > 0.5 ? formatHex(color) ?? null : null
}

export function measureContrast(foreground: string, background: string): number {
  return wcagContrast(foreground, background)
}

export function measureLuminance(color: string): number {
  return wcagLuminance(color)
}

/** Weighted average of colors in OKLab (a perceptual average: no muddy greys between two hues). */
export function averageColors(samples: readonly { color: string, weight: number }[]): string | null {
  let totalWeight = 0
  const sum = { l: 0, a: 0, b: 0 }
  for (const sample of samples) {
    const lab = toOklab(sample.color)
    if (!lab || sample.weight <= 0) continue
    sum.l += lab.l * sample.weight
    sum.a += lab.a * sample.weight
    sum.b += lab.b * sample.weight
    totalWeight += sample.weight
  }
  if (!totalWeight) return null
  return formatHex({ mode: 'oklab', l: sum.l / totalWeight, a: sum.a / totalWeight, b: sum.b / totalWeight }) ?? null
}

function readOklch(color: string): Oklch {
  return toOklch(color) ?? { mode: 'oklch', l: 0, c: 0, h: 0 }
}

/** The same hue lighter or darker (OKLCH lightness 0–1), chroma kept within reach. */
export function shiftLightness(color: string, lightness: number, chromaFactor = 1): string {
  const lch = readOklch(color)
  return formatHex({ ...lch, l: Math.min(1, Math.max(0, lightness)), c: lch.c * chromaFactor }) ?? color
}

export function readLightness(color: string): number {
  return readOklch(color).l
}

/** Grey, white or black: no hue worth taking for a palette. */
export function isNeutral(color: string): boolean {
  const lch = readOklch(color)
  return lch.c < 0.035 || lch.l > 0.97 || lch.l < 0.08
}

const YELLOW_HUES = { from: 70, to: 118 }
const YELLOW_MIN_CHROMA = 0.07
const YELLOW_MIN_LIGHTNESS = 0.55

/** Yellow, gold, amber or mustard: a gold ribbon would melt into it. */
export function isYellowish(color: string): boolean {
  const lch = readOklch(color)
  const hue = lch.h ?? 0
  return lch.c >= YELLOW_MIN_CHROMA && lch.l >= YELLOW_MIN_LIGHTNESS && hue >= YELLOW_HUES.from && hue <= YELLOW_HUES.to
}

const RIBBON_RED_HUE = 27
const RIBBON_RED = { lightnessBase: 0.24, lightnessScale: 0.56, minChroma: 0.11, maxChroma: 0.21, chromaScale: 2.2 } as const

/**
 * A gold tone of the ribbon as the matching tone of a deep red: darker (gold is a light color, red is not) with its
 * shading kept in order, so the satin's shadows, grain and shine still read.
 */
export function turnGoldToRed(color: string): string {
  const lch = readOklch(color)
  const lightness = RIBBON_RED.lightnessBase + lch.l * RIBBON_RED.lightnessScale
  const chroma = Math.min(RIBBON_RED.maxChroma, Math.max(RIBBON_RED.minChroma, lch.c * RIBBON_RED.chromaScale))
  return formatHex({ mode: 'oklch', l: lightness, c: chroma, h: RIBBON_RED_HUE }) ?? color
}

/**
 * The most readable ink on a background among the preferred ones (a brand color first, when it reads well), else
 * the light or the dark ink, whichever contrasts more.
 */
export function chooseInk(background: string, preferred: readonly string[], minimum: number): string {
  const readable = preferred.find(color => measureContrast(color, background) >= minimum)
  if (readable) return readable
  const softer = measureContrast(LIGHT_INK, background) >= measureContrast(DARK_INK, background) ? LIGHT_INK : DARK_INK
  if (measureContrast(softer, background) >= minimum) return softer
  // Mid-tone backgrounds (a bright red, a teal): pure white or black, whichever reads better
  return measureContrast(PURE_WHITE, background) >= measureContrast(PURE_BLACK, background) ? PURE_WHITE : PURE_BLACK
}

/** The outline around words or a logo: the opposite of what it surrounds. */
export function chooseOutline(color: string): string {
  return measureContrast(LIGHT_INK, color) >= measureContrast(DARK_INK, color) ? LIGHT_INK : DARK_INK
}

const CHANNEL_SHIFTS = [16, 8, 0] as const

function readRgb(color: string): number[] {
  const value = Number.parseInt(color.slice(1), 16)
  return CHANNEL_SHIFTS.map(shift => (value >> shift) & 0xff)
}

/** A color painted over another at some opacity (as the rasterizer blends, in sRGB). */
export function blendOver(background: string, color: string, opacity: number): string {
  const under = readRgb(background)
  const over = readRgb(color)
  const mixed = under.map((channel, index) => Math.round(channel + (over[index]! - channel) * opacity))
  return `#${mixed.map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}
