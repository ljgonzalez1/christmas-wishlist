import type { CheerioAPI } from 'cheerio'
import { isTag } from 'domhandler'
import { normalizeColor, shiftLightness, readLightness, turnGoldToRed } from './card-colors'
import { CARD_GRADIENTS, CARD_LAYERS } from './card-template'
import { selectById } from './svg-document'

/** Recoloring the card's layers: the base (face and edge), the background art and the ribbon. */
const PAINT_ATTRIBUTES = ['fill', 'stroke', 'stop-color', 'flood-color'] as const

/** Every color of a set of elements (and their descendants) through a mapping; references (url(#…)) stay. */
function mapPaint(tree: CheerioAPI, selection: ReturnType<CheerioAPI>, recolor: (color: string) => string): void {
  const mapped = new Map<string, string>()
  const elements = selection.find('*').addBack().toArray()
  for (const element of elements) {
    if (!isTag(element)) continue
    for (const attribute of PAINT_ATTRIBUTES) {
      const value = element.attribs[attribute]
      if (!value || value === 'none' || value.startsWith('url(')) continue
      const color = normalizeColor(value)
      if (!color) continue
      if (!mapped.has(color)) mapped.set(color, recolor(color))
      element.attribs[attribute] = mapped.get(color)!
    }
  }
}

function selectGradient(tree: CheerioAPI, id: string) {
  return tree(`linearGradient[id="${id}"], radialGradient[id="${id}"]`)
}

const EDGE_STEPS = [0.22, -0.1, -0.24] as const

/** The face takes the color; the edge, a light-to-dark version of it (the card keeps its thickness). */
export function paintBase(tree: CheerioAPI, color: string): void {
  selectById(tree, CARD_LAYERS.face).attr('fill', color)
  const lightness = readLightness(color)
  selectGradient(tree, CARD_GRADIENTS.edge).find('stop').each((index, stop) => {
    tree(stop).attr('stop-color', shiftLightness(color, lightness + (EDGE_STEPS[index] ?? -0.3)))
  })
}

/**
 * The background art over the new base: its deep gradient in shades of the base (so the base still rules), and its
 * variations (glows, waves, rings, lines, bokeh, sparkles) in the site's colors, subdued; the whole layer at most
 * half opaque so the base, the logo and the name show through.
 */
export function paintArt(tree: CheerioAPI, base: string, palette: readonly string[], isInkLight: boolean): void {
  const variations = palette.length ? palette : [base]
  const lightness = readLightness(base)
  // Shades move away from the ink (darker under light letters, lighter under dark ones): the name keeps its contrast
  const direction = isInkLight ? -1 : 1
  const shades = [0.16, 0.05, 0.02, 0.12]
  selectGradient(tree, CARD_GRADIENTS.art).find('stop').each((index, stop) => {
    tree(stop).attr('stop-color', shiftLightness(base, lightness + direction * (shades[index] ?? 0.1)))
  })
  CARD_GRADIENTS.glows.forEach((id, index) => {
    selectGradient(tree, id).find('stop').attr('stop-color', shiftLightness(variations[index % variations.length]!, isInkLight ? 0.42 : 0.86, 0.6))
  })
  const art = selectById(tree, CARD_LAYERS.art)
  art.children('g').each((_index, group) => {
    mapPaint(tree, tree(group), color => shiftLightness(pickPaletteColor(variations, color), isInkLight ? 0.9 : 0.35, 0.45))
  })
}

/** The palette color a line or sparkle takes (always the same one for the same original color). */
function pickPaletteColor(palette: readonly string[], original: string): string {
  const code = [...original].reduce((sum, character) => sum + character.charCodeAt(0), 0)
  return palette[code % palette.length]!
}

/** The art layer, as it is or tinted, at a given opacity (≤ 0.5 on branded cards). */
export function fadeArt(tree: CheerioAPI, opacity: number): void {
  selectById(tree, CARD_LAYERS.art).attr('opacity', String(Math.min(0.5, Math.max(0, opacity))))
}

/** On a yellow card the gold ribbon (and its bow) turns red, keeping its shading, grain and shine. */
export function paintRibbonRed(tree: CheerioAPI): void {
  for (const id of CARD_GRADIENTS.ribbon) mapPaint(tree, selectGradient(tree, id), turnGoldToRed)
  mapPaint(tree, selectById(tree, CARD_LAYERS.ribbon), color => (isRibbonTone(color) ? turnGoldToRed(color) : color))
}

/** Gold and cream tones of the ribbon (its near-black shadows and pure whites stay as they are). */
function isRibbonTone(color: string): boolean {
  const lightness = readLightness(color)
  return lightness > 0.3 && lightness < 0.985
}

/** The "Gift Card" words and their underline in the ink that reads on the card. */
export function paintWords(tree: CheerioAPI, ink: string): void {
  const words = selectById(tree, CARD_LAYERS.words)
  words.find('path').first().attr('fill', ink)
  const underline = words.find('path').last()
  underline.attr({ 'stroke': ink, 'stroke-opacity': '0.7' })
}

/**
 * The colors the art spreads over large areas (its gradients and glows, with their own opacity), to check the ink
 * against all of them. Thin lines and sparkles are left out: they never sit under a whole letter.
 */
export function listArtColors(tree: CheerioAPI): { color: string, opacity: number }[] {
  const colors: { color: string, opacity: number }[] = []
  for (const id of [CARD_GRADIENTS.art, ...CARD_GRADIENTS.glows]) {
    selectGradient(tree, id).find('stop').each((_index, stop) => {
      const color = normalizeColor(tree(stop).attr('stop-color'))
      if (color) colors.push({ color, opacity: Number(tree(stop).attr('stop-opacity') ?? 1) })
    })
  }
  return colors
}
