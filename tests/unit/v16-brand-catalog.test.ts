import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countCatalogBrands, findCatalogBrand } from '../../server/modules/card-art/brand-catalog'
import { measureContrast } from '../../server/modules/card-art/card-colors'
import { composeBrandCard } from '../../server/modules/card-art/card-composer'
import { CARD_LAYERS } from '../../server/modules/card-art/card-template'
import { parseSvg, selectById } from '../../server/modules/card-art/svg-document'

interface RawBrand { slug: string, domains: string[], logoUrl: string | null, theme: { baseColor: string | null, ink: string, artOpacity: number | null } }
const catalog = JSON.parse(readFileSync('server/card-art/brands.json', 'utf8')) as { brands: RawBrand[] }

describe('the catalog of known companies', () => {
  it('holds about two hundred companies, each domain once, no pictures inside', async () => {
    expect(await countCatalogBrands()).toBeGreaterThanOrEqual(180)
    const domains = catalog.brands.flatMap(brand => brand.domains)
    expect(new Set(domains).size).toBe(domains.length)
    expect(readFileSync('server/card-art/brands.json', 'utf8')).not.toMatch(/data:image|base64/)
    for (const brand of catalog.brands) expect(brand.logoUrl === null || /^https?:\/\//.test(brand.logoUrl), brand.slug).toBe(true)
  })

  it('keeps themes that read well and patterns at 50 % at most', () => {
    for (const brand of catalog.brands) {
      expect(measureContrast(brand.theme.ink, brand.theme.baseColor ?? '#3b2372'), brand.slug).toBeGreaterThanOrEqual(4.5)
      expect(brand.theme.artOpacity === null || brand.theme.artOpacity <= 0.5, brand.slug).toBe(true)
    }
  })

  it('recognises a company by its domain or any subdomain, whatever the path', async () => {
    expect((await findCatalogBrand('https://www.falabella.com/falabella-cl/product/123'))?.slug).toBe('falabella')
    expect((await findCatalogBrand('https://tienda.falabella.com/'))?.slug).toBe('falabella')
    expect((await findCatalogBrand('https://www.arte59.cl/collections/merino-superwash-dk-arte59'))?.slug).toBe('arte59')
    expect((await findCatalogBrand('https://www.jansport.cl/bolso-unisex-weekender-mini-duffe-jansport-js0a85vg008-zmi/p'))?.slug).toBe('jansport')
    expect((await findCatalogBrand('https://play.google.com/store/apps'))?.slug).toBe('google-play')
    expect(await findCatalogBrand('https://www.google.com/')).toBeNull()
    expect(await findCatalogBrand('https://falabella.com.evil.example/')).toBeNull()
    expect(await findCatalogBrand('https://notfalabella.com/')).toBeNull()
    expect(await findCatalogBrand('not a link')).toBeNull()
  })

  it('draws a company with its kept theme and name style, without deciding anything again', async () => {
    const brand = (await findCatalogBrand('https://www.hm.com/'))!
    const tree = parseSvg(await composeBrandCard({ name: brand.name, logo: null, baseColor: brand.theme.baseColor, palette: brand.theme.palette, nameStyle: brand.nameStyle }, brand.theme))
    expect(selectById(tree, CARD_LAYERS.face).attr('fill')).toBe(brand.theme.baseColor)
    expect(selectById(tree, CARD_LAYERS.logotype).find('path').last().attr('fill')).toBe(brand.theme.ink)
  }, 60_000)
})
