import { load, type CheerioAPI } from 'cheerio'

/** SVG pictures are edited as XML documents (cheerio in XML mode: namespaces, self-closing tags and case kept). */
export function parseSvg(svg: string): CheerioAPI {
  return load(svg, { xml: { xmlMode: true, decodeEntities: false } })
}

export function serializeSvg(tree: CheerioAPI): string {
  return tree.xml()
}

/** A layer or element by its id ("capa3-imagen"); an empty selection when the picture lacks it. */
export function selectById(tree: CheerioAPI, id: string) {
  return tree(`[id="${id}"]`)
}
