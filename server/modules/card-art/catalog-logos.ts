import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { extractBrand } from './brand/brand-extractor'
import { findLogo } from './brand/logo-candidates'
import type { CatalogBrand } from './brand-catalog'

/**
 * The logos of the catalog's companies: read once per company (from the address the catalog keeps; when that fails,
 * from the gift card's own link), kept in the database and shared by every gift card of that company. A company
 * whose logo could not be read is tried again after a week.
 */
const RETRY_WITHOUT_LOGO_MS = 7 * 24 * 60 * 60 * 1000

interface StoredLogo {
  logo: Buffer | null
  readAt: Date
}

async function findStoredLogo(runner: QueryRunner, slug: string): Promise<StoredLogo | null> {
  const [row] = await runner<StoredLogo[]>`SELECT logo, read_at FROM brand_logos WHERE slug = ${slug}`
  return row ?? null
}

async function saveLogo(runner: QueryRunner, slug: string, sourceUrl: string | null, logo: Buffer | null): Promise<void> {
  await runner`
    INSERT INTO brand_logos (slug, source_url, logo, read_at) VALUES (${slug}, ${sourceUrl}, ${logo}, now())
    ON CONFLICT (slug) DO UPDATE SET source_url = EXCLUDED.source_url, logo = EXCLUDED.logo, read_at = now()`
}

async function readLogo(brand: CatalogBrand, giftLink: string): Promise<{ logo: Buffer | null, source: string | null }> {
  if (brand.logoUrl) {
    const found = await findLogo([{ url: brand.logoUrl }]).catch(() => null)
    if (found) return { logo: found.png, source: brand.logoUrl }
  }
  const findings = await extractBrand(giftLink).catch(() => null)
  return { logo: findings?.logo?.png ?? null, source: findings?.logo?.source ?? null }
}

/** The company's logo (null: it has none usable); read from its site only the first time. */
export async function getCatalogLogo(brand: CatalogBrand, giftLink: string): Promise<Buffer | null> {
  if (!brand.hasLogo) return null
  const database = getDatabase()
  const stored = await findStoredLogo(database, brand.slug)
  if (stored && (stored.logo || Date.now() - stored.readAt.getTime() < RETRY_WITHOUT_LOGO_MS)) return stored.logo
  const { logo, source } = await readLogo(brand, giftLink)
  await saveLogo(database, brand.slug, source, logo)
  return logo
}
