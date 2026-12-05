import type { CheerioAPI } from 'cheerio'
import { blendOver, chooseInk, chooseOutline, isNeutral, isYellowish, measureContrast, measureLuminance } from './card-colors'
import { fillLogoLayer } from './card-logo-layer'
import { fadeArt, listArtColors, paintArt, paintBase, paintRibbonRed, paintWords } from './card-recolor'
import { CARD_LAYERS, openCardTemplate } from './card-template'
import { chooseLogoOutline, prepareLogo } from './logo-raster'
import type { FontFace } from './svg-fonts'
import { selectById, serializeSvg } from './svg-document'

/** How the company's name is written: the font, in capitals or as it is, or not at all (a logo that already says it). */
export interface NameStyle {
  font: FontFace
  isUppercase: boolean
  isHidden: boolean
}

/** What a gift card is drawn with; every part may be missing (each one falls back on its own). */
export interface CardDesign {
  /** The company's name (at most 15 characters are drawn) */
  name: string | null
  /** Its logo: a PNG with real transparency */
  logo: Buffer | null
  /** The average color of the logo (or of the site when the logo has none) */
  baseColor: string | null
  /** The site's own colors, most used first (neutral ones left out) */
  palette: string[]
  nameStyle?: NameStyle
}

/**
 * Every color and opacity decision of a company card, settled so that the name reads well. Worked out when the card
 * is drawn, or kept ready in the catalog of known companies (then nothing is decided again).
 */
export interface CardTheme {
  baseColor: string | null
  /** Colors of the background patterns */
  palette: string[]
  /** The company's name, and the outline around it */
  ink: string
  nameOutline: string
  /** The "Gift Card" words */
  wordsInk: string
  /** The patterns' opacity (at most 0.5), or null when they had to go for the name to read */
  artOpacity: number | null
  isRibbonRed: boolean
}

export const DEFAULT_NAME_STYLE: NameStyle = { font: 'sansBold', isUppercase: false, isHidden: false }
/** The template's own face color (purple), used when no base color could be found. */
const TEMPLATE_BASE = '#3b2372'
const READABLE_CONTRAST = 4.5
const ART_OPACITY_STEPS = [0.5, 0.32, 0.18] as const

/** The generic card: the template without its logo layer (no emblem nor logotype that belongs to nobody). */
export async function composeGenericCard(): Promise<string> {
  const tree = await openCardTemplate()
  selectById(tree, CARD_LAYERS.logo).remove()
  return serializeSvg(tree)
}

/** Whether the ink reads on every color the art leaves on the card at that opacity. */
function isInkReadable(tree: CheerioAPI, background: string, ink: string, opacity: number): boolean {
  return listArtColors(tree).every(({ color, opacity: own }) => measureContrast(ink, blendOver(background, color, opacity * own)) >= READABLE_CONTRAST)
}

function paintCardColors(tree: CheerioAPI, baseColor: string | null, palette: string[], ink: string): void {
  if (!baseColor) return
  paintBase(tree, baseColor)
  paintArt(tree, baseColor, palette, measureLuminance(ink) > measureLuminance(baseColor))
}

/** Paints the card's colors on the tree and decides the rest (the art at the highest opacity that keeps the name readable). */
function settleTheme(tree: CheerioAPI, design: Pick<CardDesign, 'baseColor' | 'palette'>): CardTheme {
  const background = design.baseColor ?? TEMPLATE_BASE
  const palette = design.palette.filter(color => !isNeutral(color))
  // The site's main color writes the name when it reads well; otherwise light or dark ink
  const ink = chooseInk(background, palette.slice(0, 1), READABLE_CONTRAST)
  paintCardColors(tree, design.baseColor, palette, ink)
  return {
    baseColor: design.baseColor,
    palette,
    ink,
    nameOutline: chooseOutline(ink),
    wordsInk: chooseInk(background, [], READABLE_CONTRAST),
    artOpacity: ART_OPACITY_STEPS.find(step => isInkReadable(tree, background, ink, step)) ?? null,
    isRibbonRed: isYellowish(background),
  }
}

/** The theme a card with these colors gets (what the catalog of known companies keeps). */
export async function resolveCardTheme(design: Pick<CardDesign, 'baseColor' | 'palette'>): Promise<CardTheme> {
  return settleTheme(await openCardTemplate(), design)
}

/** A company's card; with a theme (from the catalog) its colors are taken as they are. */
export async function composeBrandCard(design: CardDesign, theme?: CardTheme): Promise<string> {
  const tree = await openCardTemplate()
  if (theme) paintCardColors(tree, theme.baseColor, theme.palette, theme.ink)
  const settled = theme ?? settleTheme(tree, design)
  if (settled.artOpacity === null) selectById(tree, CARD_LAYERS.art).remove()
  else fadeArt(tree, Math.min(settled.artOpacity, ART_OPACITY_STEPS[0]))
  paintWords(tree, settled.wordsInk)
  if (settled.isRibbonRed) paintRibbonRed(tree)
  // The logo's outline answers to the logo's own color (the card's color is the ink's business)
  const logo = design.logo ? await chooseLogoOutline(design.logo).then(outline => prepareLogo(design.logo!, outline)).catch(() => null) : null
  const style = design.nameStyle ?? DEFAULT_NAME_STYLE
  const name = style.isHidden && logo ? null : design.name
  await fillLogoLayer(tree, { logo, name, ink: settled.ink, outline: settled.nameOutline, font: style.font, isUppercase: style.isUppercase })
  return serializeSvg(tree)
}
