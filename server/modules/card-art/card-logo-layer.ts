import type { CheerioAPI } from 'cheerio'
import { buildTextPath, measureText, type FontFace, type TextStyle } from './svg-fonts'
import { CARD_LAYERS, LOGO_GEOMETRY } from './card-template'
import type { PreparedLogo } from './logo-raster'
import { selectById } from './svg-document'

/**
 * The logo layer: the company's emblem (its logo, with its outline) and logotype (its name), each replacing the
 * template's, or gone. Nothing found: the whole layer goes (a card without information never shows the template's).
 */
export interface LogoContent {
  logo: PreparedLogo | null
  name: string | null
  /** Fill of the name, and the outline around it */
  ink: string
  outline: string
  /** How the name is written (bold sans-serif as it is, unless the catalog says otherwise) */
  font?: FontFace
  isUppercase?: boolean
}

export const MAX_NAME_LENGTH = 15
const NAME_GAP = 22
const EMBLEM_MAX_WIDTH_WITH_NAME = 220
const LETTER_SPACING_RATIO = 0.02
const OUTLINE_RATIO = 0.13
/** Rounding of the proportional size may overshoot by a hair */
const FIT_TOLERANCE = 0.5

/** At most 15 characters: longer names keep 14 and an ellipsis. */
export function truncateName(name: string): string {
  const characters = [...name.trim()]
  return characters.length <= MAX_NAME_LENGTH ? characters.join('') : `${characters.slice(0, MAX_NAME_LENGTH - 1).join('').trimEnd()}…`
}

function buildStyle(size: number): TextStyle {
  return { size, letterSpacing: size * LETTER_SPACING_RATIO, anchor: 'start', baseline: 'central' }
}

/** The largest size (down to the minimum) at which the name fits; below it, letters go until it does. */
async function fitName(name: string, width: number, font: FontFace): Promise<{ text: string, size: number }> {
  const measured = await measureText(font, name, buildStyle(LOGO_GEOMETRY.logotypeMaxSize))
  const size = Math.max(LOGO_GEOMETRY.logotypeMinSize, Math.min(LOGO_GEOMETRY.logotypeMaxSize, LOGO_GEOMETRY.logotypeMaxSize * width / Math.max(measured, 1)))
  let text = name
  while ([...text].length > 1 && await measureText(font, text, buildStyle(size)) > width + FIT_TOLERANCE) {
    text = `${[...text].slice(0, -2).join('').trimEnd()}…`
  }
  return { text, size }
}

/** The emblem's box: as tall as the template's circle, as wide as the space allows. */
function placeEmblem(tree: CheerioAPI, logo: PreparedLogo, maxWidth: number): number {
  const maxHeight = LOGO_GEOMETRY.emblemRadius * 2
  const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height)
  const width = logo.width * scale
  const height = logo.height * scale
  const left = LOGO_GEOMETRY.emblemCenter.x - LOGO_GEOMETRY.emblemRadius
  const emblem = selectById(tree, CARD_LAYERS.emblem)
  emblem.empty().attr('transform', `translate(${(left + width / 2).toFixed(2)} ${LOGO_GEOMETRY.emblemCenter.y})`)
  const image = tree('<image/>')
  image.attr({
    x: (-width / 2).toFixed(2), y: (-height / 2).toFixed(2), width: width.toFixed(2), height: height.toFixed(2),
    preserveAspectRatio: 'xMidYMid meet', href: `data:image/png;base64,${logo.png.toString('base64')}`,
  })
  emblem.append(image)
  return left + width
}

async function placeName(tree: CheerioAPI, content: LogoContent & { name: string }, startX: number): Promise<void> {
  const font = content.font ?? 'sansBold'
  const written = content.isUppercase ? content.name.toLocaleUpperCase('es') : content.name
  const { text, size } = await fitName(truncateName(written), LOGO_GEOMETRY.logotypeRight - startX, font)
  const pathData = await buildTextPath(font, text, startX, LOGO_GEOMETRY.logotypeStart.y, buildStyle(size))
  const logotype = selectById(tree, CARD_LAYERS.logotype)
  logotype.empty().removeAttr('font-family')
  const outline = tree('<path/>').attr({ 'd': pathData, 'fill': content.outline, 'stroke': content.outline, 'stroke-width': (size * OUTLINE_RATIO).toFixed(2), 'stroke-linejoin': 'round' })
  logotype.append(outline).append(tree('<path/>').attr({ d: pathData, fill: content.ink }))
}

export async function fillLogoLayer(tree: CheerioAPI, content: LogoContent): Promise<void> {
  const name = content.name?.trim() || null
  if (!content.logo && !name) {
    selectById(tree, CARD_LAYERS.logo).remove()
    return
  }
  let nameStart = LOGO_GEOMETRY.logotypeAloneStart.x
  if (content.logo) {
    const maxWidth = name ? EMBLEM_MAX_WIDTH_WITH_NAME : LOGO_GEOMETRY.logotypeRight - (LOGO_GEOMETRY.emblemCenter.x - LOGO_GEOMETRY.emblemRadius)
    nameStart = placeEmblem(tree, content.logo, maxWidth) + NAME_GAP
  }
  else {
    selectById(tree, CARD_LAYERS.emblem).remove()
  }
  if (name) await placeName(tree, { ...content, name }, nameStart)
  else selectById(tree, CARD_LAYERS.logotype).remove()
}
