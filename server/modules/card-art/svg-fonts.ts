import opentype, { type Font } from 'opentype.js'
import { CARD_ART_FILES, readArtFile } from './card-art-files'

/** The three faces the pictures use: a Georgia-like serif, an Arial-like sans and its bold. */
export type FontFace = 'serif' | 'sans' | 'sansBold'

/** Each face as its Latin subset first, then the extended one for the letters it lacks. */
type FontStack = Font[]

const stacks = new Map<FontFace, Promise<FontStack>>()

function convertToArrayBuffer(data: Buffer): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
}

async function loadStack(face: FontFace): Promise<FontStack> {
  const files = await Promise.all(CARD_ART_FILES[face].map(name => readArtFile(name)))
  return files.map(data => opentype.parse(convertToArrayBuffer(data)))
}

export function loadFontStack(face: FontFace): Promise<FontStack> {
  const loaded = stacks.get(face) ?? loadStack(face)
  stacks.set(face, loaded)
  return loaded
}

/** How a line of text is drawn. */
export interface TextStyle {
  size: number
  letterSpacing: number
  /** Where x lies on the line */
  anchor: 'start' | 'middle' | 'end'
  /** "central": y is the middle of the capitals (as dominant-baseline="central") */
  baseline: 'alphabetic' | 'central'
}

interface PlacedGlyph {
  font: Font
  glyph: opentype.Glyph
  x: number
}

/** The first font of the stack that has the letter (or the first one, drawing nothing). */
function findGlyph(stack: FontStack, character: string): { font: Font, glyph: opentype.Glyph } {
  for (const font of stack) {
    const glyph = font.charToGlyph(character)
    if (glyph.index !== 0) return { font, glyph }
  }
  return { font: stack[0]!, glyph: stack[0]!.charToGlyph(character) }
}

function layOutGlyphs(stack: FontStack, text: string, style: TextStyle): { glyphs: PlacedGlyph[], width: number } {
  const glyphs: PlacedGlyph[] = []
  let cursor = 0
  for (const character of [...text]) {
    const { font, glyph } = findGlyph(stack, character)
    glyphs.push({ font, glyph, x: cursor })
    cursor += (glyph.advanceWidth ?? 0) * (style.size / font.unitsPerEm) + style.letterSpacing
  }
  // The spacing after the last letter is not part of the text
  return { glyphs, width: Math.max(0, cursor - (glyphs.length ? style.letterSpacing : 0)) }
}

/** Width of a line of text in user units. */
export async function measureText(face: FontFace, text: string, style: TextStyle): Promise<number> {
  return layOutGlyphs(await loadFontStack(face), text, style).width
}

/** Height of the capitals above the baseline (for "central" and for boxes). */
export async function measureCapHeight(face: FontFace, size: number): Promise<number> {
  const [font] = await loadFontStack(face)
  const capHeight = (font!.tables.os2 as { sCapHeight?: number } | undefined)?.sCapHeight ?? font!.ascender * 0.7
  return capHeight * size / font!.unitsPerEm
}

const COORDINATE_DECIMALS = 2

/** The text as one SVG path ("d"), placed like an SVG <text> at (x, y). */
export async function buildTextPath(face: FontFace, text: string, originX: number, originY: number, style: TextStyle): Promise<string> {
  const stack = await loadFontStack(face)
  const { glyphs, width } = layOutGlyphs(stack, text, style)
  const startX = style.anchor === 'middle' ? originX - width / 2 : style.anchor === 'end' ? originX - width : originX
  const baselineY = style.baseline === 'central' ? originY + await measureCapHeight(face, style.size) / 2 : originY
  return glyphs.map((placed) => {
    const path = placed.glyph.getPath(startX + placed.x, baselineY, style.size)
    return path.toPathData(COORDINATE_DECIMALS)
  }).join('')
}
