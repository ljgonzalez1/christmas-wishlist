import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import type { ProcessedImage } from '../images/image-processing'
import { attachPicture } from './art-attach'
import { finishArtJob, type ArtJob } from './art-repository'
import type { CatalogBrand } from './brand-catalog'
import { getCatalogLogo } from './catalog-logos'
import { describeCatalogFingerprint, drawCatalogCard } from './catalog-pictures'
import { computeArtVersion, drawSharedPicture } from './shared-pictures'

/**
 * A gift card of a company in the catalog: its name, style and colors come from the catalog as they are; its logo is
 * the company's (read once, shared); the card itself is drawn once per company and copied to each gift.
 */
export async function drawFromCatalog(job: ArtJob, brand: CatalogBrand): Promise<void> {
  const logo = await getCatalogLogo(brand, job.url!)
  const fingerprint = await describeCatalogFingerprint(brand, logo)
  const drawnFrom = `catalog:${fingerprint}`
  const isCurrent = drawnFrom === job.drawnFrom && job.photoId !== null
  if (!isCurrent) {
    const picture: ProcessedImage = await drawCatalogCard(brand, logo, fingerprint).catch((error: unknown) => {
      logger.warn('catalog card could not be drawn: generic card instead', { giftId: job.giftId, brand: brand.slug, error: describeError(error) })
      return drawSharedPicture('giftcard')
    })
    await attachPicture(job, picture)
  }
  logger.info('gift card drawn from the catalog', { giftId: job.giftId, brand: brand.slug, hasLogo: Boolean(logo), isDrawn: !isCurrent })
  await finishArtJob(getDatabase(), job, { drawnFrom, artVersion: await computeArtVersion(), isDrawn: !isCurrent }, null)
}
