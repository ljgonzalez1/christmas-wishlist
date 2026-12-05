import { z } from 'zod'
import { readArtFile } from './card-art-files'
import type { CardTheme, NameStyle } from './card-composer'

/**
 * The catalog of known companies (server/card-art/brands.json): companies that sell gift cards in Chile or online,
 * each with its addresses, its name as it is written, the style of that name and a theme already settled for
 * contrast. A gift card whose link belongs to one of them is drawn from the catalog: no visit to read its name or
 * colors, only its logo, once per company (from the address the catalog keeps, on the company's own site). The file
 * is built by `yarn brands:catalog` (scripts/build-brand-catalog.ts) and holds no pictures.
 */
const HEX = z.string().regex(/^#[0-9a-f]{6}$/)
const DOMAIN = z.string().regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/)

const catalogBrandSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,39}$/),
  name: z.string().min(1).max(40),
  domains: z.array(DOMAIN).min(1).max(12),
  nameStyle: z.object({ font: z.enum(['serif', 'sans', 'sansBold']), isUppercase: z.boolean(), isHidden: z.boolean() }),
  logoUrl: z.url({ protocol: /^https?$/ }).nullable(),
  hasLogo: z.boolean(),
  theme: z.object({
    baseColor: HEX.nullable(),
    palette: z.array(HEX).max(4),
    ink: HEX,
    nameOutline: HEX,
    wordsInk: HEX,
    artOpacity: z.number().min(0).max(0.5).nullable(),
    isRibbonRed: z.boolean(),
  }),
})

const catalogSchema = z.object({ version: z.number().int(), brands: z.array(catalogBrandSchema) })

export interface CatalogBrand {
  slug: string
  name: string
  domains: string[]
  nameStyle: NameStyle
  /** The logo's address on the company's own site; null: the logo is read from the gift card's link */
  logoUrl: string | null
  /** false: the site shows no logo worth taking (a campaign, someone else's, an icon): the name alone is drawn */
  hasLogo: boolean
  theme: CardTheme
}

export const BRAND_CATALOG_FILE = 'brands.json'
let loading: Promise<Map<string, CatalogBrand>> | null = null

/** Every domain of the catalog → its company (a broken file counts as an empty catalog: the site is read instead). */
function loadCatalog(): Promise<Map<string, CatalogBrand>> {
  loading ??= readArtFile(BRAND_CATALOG_FILE)
    .then((file) => {
      const catalog = catalogSchema.parse(JSON.parse(file.toString('utf8')))
      return new Map(catalog.brands.flatMap(brand => brand.domains.map(domain => [domain, brand] as const)))
    })
    .catch(() => new Map<string, CatalogBrand>())
  return loading
}

/** The host and every parent domain of it, most specific first (tienda.falabella.com → falabella.com → com). */
function listHostSuffixes(link: string): string[] {
  try {
    const host = new URL(link).hostname.toLowerCase().replace(/\.$/, '')
    const labels = host.split('.')
    return labels.slice(0, -1).map((_label, index) => labels.slice(index).join('.'))
  }
  catch {
    return []
  }
}

/** The company of a link, when its domain (or a parent of it) is in the catalog. */
export async function findCatalogBrand(link: string | null): Promise<CatalogBrand | null> {
  if (!link) return null
  const catalog = await loadCatalog()
  for (const suffix of listHostSuffixes(link)) {
    const brand = catalog.get(suffix)
    if (brand) return brand
  }
  return null
}

export async function countCatalogBrands(): Promise<number> {
  return new Set([...(await loadCatalog()).values()].map(brand => brand.slug)).size
}
