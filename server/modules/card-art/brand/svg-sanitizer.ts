import { load } from 'cheerio'
import { isTag } from 'domhandler'

/**
 * A logo SVG from another site, made safe to rasterize: no scripts, no foreign HTML, no events, and no reference to
 * anything outside itself (files, other sites, stylesheets); only its own shapes and embedded pictures remain.
 */
const DANGEROUS_ELEMENTS = 'script, foreignObject, iframe, object, embed, audio, video'
const SAFE_REFERENCE = /^(?:#|data:image\/(?:png|jpeg|gif|webp);)/i

export function sanitizeSvg(svg: string, fill: string | null = null): string | null {
  const source = svg.replace(/<!DOCTYPE[\s\S]*?>/gi, '').replace(/<!ENTITY[\s\S]*?>/gi, '')
  const tree = load(source, { xml: { xmlMode: true } })
  const root = tree('svg').first()
  if (!root.length) return null
  tree(DANGEROUS_ELEMENTS).remove()
  tree('*').each((_index, element) => {
    if (!isTag(element)) return
    for (const [name, value] of Object.entries(element.attribs)) {
      const isReference = name === 'href' || name.endsWith(':href') || name === 'src'
      if (name.startsWith('on') || (isReference && !SAFE_REFERENCE.test(value.trim())) || /url\(\s*['"]?(?!#)/i.test(value)) tree(element).removeAttr(name)
    }
  })
  tree('style').each((_index, element) => {
    tree(element).text(tree(element).text().replace(/@import[^;]+;?/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none'))
  })
  if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg')
  // A Safari pinned-tab icon is one shape meant to be painted in the site's color
  if (fill) root.attr('fill', fill).attr('color', fill)
  return tree.xml(root)
}
