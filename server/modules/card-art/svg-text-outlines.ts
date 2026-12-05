import type { CheerioAPI } from 'cheerio'
import type { Element } from 'domhandler'
import { buildTextPath, type FontFace, type TextStyle } from './svg-fonts'

/**
 * Every <text> of a picture becomes a <path> drawn with the bundled fonts: the picture then looks the same on any
 * server, with or without fonts installed (rasterizers otherwise fall back to whatever font the system has).
 */
const TEXT_ONLY_ATTRIBUTES = new Set(['x', 'y', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'dominant-baseline'])
const DEFAULT_FONT_SIZE = 16

/** An attribute of the element or, failing that, of the closest ancestor that sets it (SVG inheritance). */
function readInherited(tree: CheerioAPI, element: Element, name: string): string | undefined {
  let current: Element | null = element
  while (current) {
    const value = tree(current).attr(name)
    if (value !== undefined) return value
    current = current.parent?.type === 'tag' ? current.parent as Element : null
  }
  return undefined
}

function chooseFace(family: string | undefined, weight: string | undefined): FontFace {
  const isSerif = !!family && /georgia|times|serif/i.test(family) && !/sans-serif/i.test(family.split(',').pop() ?? '')
  if (isSerif) return 'serif'
  return weight && /bold|[6-9]00/.test(weight) ? 'sansBold' : 'sans'
}

function readStyle(tree: CheerioAPI, element: Element): TextStyle {
  const anchor = readInherited(tree, element, 'text-anchor')
  return {
    size: Number.parseFloat(readInherited(tree, element, 'font-size') ?? '') || DEFAULT_FONT_SIZE,
    letterSpacing: Number.parseFloat(readInherited(tree, element, 'letter-spacing') ?? '') || 0,
    anchor: anchor === 'middle' || anchor === 'end' ? anchor : 'start',
    baseline: readInherited(tree, element, 'dominant-baseline') === 'central' ? 'central' : 'alphabetic',
  }
}

async function convertText(tree: CheerioAPI, element: Element): Promise<void> {
  const node = tree(element)
  const text = node.text()
  const face = chooseFace(readInherited(tree, element, 'font-family'), readInherited(tree, element, 'font-weight'))
  const pathData = await buildTextPath(face, text, Number.parseFloat(node.attr('x') ?? '0'), Number.parseFloat(node.attr('y') ?? '0'), readStyle(tree, element))
  const kept = Object.entries(node.attr() ?? {}).filter(([name]) => !TEXT_ONLY_ATTRIBUTES.has(name))
  const path = tree('<path/>')
  for (const [name, value] of kept) path.attr(name, value)
  path.attr('d', pathData || 'M0 0')
  node.replaceWith(path)
}

/** Converts every <text> of the document (in place). */
export async function convertTextToPaths(tree: CheerioAPI): Promise<void> {
  for (const element of tree('text').toArray()) await convertText(tree, element)
}
