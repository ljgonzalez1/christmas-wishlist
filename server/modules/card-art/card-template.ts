import type { CheerioAPI } from 'cheerio'
import { CARD_ART_FILES, readArtFile } from './card-art-files'
import { parseSvg, serializeSvg } from './svg-document'
import { convertTextToPaths } from './svg-text-outlines'

/**
 * The gift card picture's layers (Inkscape layers of server/card-art/gift-giftcard.svg). Shadows, reflections and the
 * ribbon are always kept; the base, the background art, the logo and the "Gift Card" words are what a card adapts.
 */
export const CARD_LAYERS = {
  shadows: 'capa1-sombras-tarjeta',
  base: 'capa2-tarjeta-base',
  face: 'cara-tarjeta',
  edge: 'canto-tarjeta',
  art: 'capa3-imagen',
  logo: 'capa4-logo',
  emblem: 'emblema',
  logotype: 'logotipo',
  words: 'capa5-texto',
  reflection: 'capa6-reflejo',
  ribbon: 'capa7-lazo',
} as const

/** Gradients the base, the art and the ribbon paint with. */
export const CARD_GRADIENTS = {
  edge: 'canto',
  art: 'artBase',
  glows: ['glow', 'glow2'],
  ribbon: ['oro', 'oroH', 'capH', 'capV'],
} as const

/**
 * Where things sit, in the logo layer's own coordinates (it is scaled 1.28 around (166, 280) and, with the whole
 * card, rotated -7°): the emblem's circle and the start of the logotype's first line.
 */
export const LOGO_GEOMETRY = {
  emblemCenter: { x: 222, y: 336 },
  emblemRadius: 56,
  logotypeStart: { x: 298, y: 336 },
  /** Without an emblem the name starts where the emblem's circle began */
  logotypeAloneStart: { x: 168, y: 336 },
  /** The name must end before the vertical ribbon (x 694.8 on the card, 579 here) with a margin */
  logotypeRight: 555,
  logotypeMaxSize: 50,
  logotypeMinSize: 22,
} as const

let converted: Promise<string> | null = null

async function prepareTemplate(name: string): Promise<string> {
  const tree = parseSvg((await readArtFile(name)).toString('utf8'))
  await convertTextToPaths(tree)
  return serializeSvg(tree)
}

/** The gift card picture with its words already drawn as paths (prepared once). */
export function readCardTemplate(): Promise<string> {
  converted ??= prepareTemplate(CARD_ART_FILES.giftcard).catch((error: unknown) => {
    converted = null
    throw error
  })
  return converted
}

/** A fresh, editable copy of the gift card picture. */
export async function openCardTemplate(): Promise<CheerioAPI> {
  return parseSvg(await readCardTemplate())
}

/** The money picture (bills and coins) with its words drawn as paths. */
export function readMoneyTemplate(): Promise<string> {
  return prepareTemplate(CARD_ART_FILES.money)
}
