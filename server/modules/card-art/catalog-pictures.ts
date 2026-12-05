import { createHash } from 'node:crypto'
import { adoptDrawnPicture, type ProcessedImage } from '../images/image-processing'
import { buildArtKey } from '../storage/file-keys'
import { keepArtPicture, readArtPicture } from './art-store'
import type { CatalogBrand } from './brand-catalog'
import { composeBrandCard } from './card-composer'
import { renderPicture } from './card-rasterizer'
import { computeArtVersion, computeSharedFingerprint } from './shared-pictures'

/**
 * One card per company of the catalog, drawn once and kept in the file store (`_art/catalog-<slug>-<fingerprint>`):
 * every gift card of that company gets a copy of it, without drawing it again. The fingerprint covers the catalog
 * entry, the logo, the drawing and the release's drawing code: a change in any of them draws it again.
 */
const FINGERPRINT_LENGTH = 32

export async function describeCatalogFingerprint(brand: CatalogBrand, logo: Buffer | null): Promise<string> {
  const source = JSON.stringify({
    brand, logo: logo ? createHash('sha256').update(logo).digest('hex') : null,
    template: await computeSharedFingerprint('giftcard'), art: await computeArtVersion(),
  })
  return createHash('sha256').update(source).digest('hex').slice(0, FINGERPRINT_LENGTH)
}

/** The company's card (drawn now when it is not in the file store yet: seconds of CPU, the background job only). */
export async function drawCatalogCard(brand: CatalogBrand, logo: Buffer | null, fingerprint: string): Promise<ProcessedImage> {
  const key = buildArtKey('gifts', `catalog-${brand.slug}`, fingerprint.slice(0, 16))
  const stored = await readArtPicture('gifts', key)
  if (stored) return adoptDrawnPicture(stored)
  const svg = await composeBrandCard({ name: brand.name, logo, baseColor: brand.theme.baseColor, palette: brand.theme.palette, nameStyle: brand.nameStyle }, brand.theme)
  const picture = await renderPicture(svg)
  await keepArtPicture('gifts', key, picture, `catalog-${brand.slug}`)
  return adoptDrawnPicture(picture)
}
