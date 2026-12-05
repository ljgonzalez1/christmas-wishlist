import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { adoptDrawnPicture, type ProcessedImage } from '../images/image-processing'
import { buildArtKey } from '../storage/file-keys'
import { attachPicture } from './art-attach'
import { keepArtPicture, readArtPicture } from './art-store'
import { drawFromCatalog } from './art-catalog-drawing'
import { finishArtJob, saveBrandReading, type ArtJob } from './art-repository'
import { findCatalogBrand } from './brand-catalog'
import {
  describeBrandFingerprint, hasBrandLook, shouldReadBrand, isBrandAllowed, pickRetryDelay, UNREACHABLE_RETRY_SECONDS, type ArtRules,
  type BrandReadingState,
} from './art-plan'
import { extractBrand } from './brand/brand-extractor'
import { composeBrandCard } from './card-composer'
import { renderPicture } from './card-rasterizer'
import { computeArtVersion, computeSharedFingerprint, drawSharedPicture } from './shared-pictures'

/**
 * One gift's picture: reads its company's site when needed (once per link), decides what to draw, draws it, stores
 * the gift's new copy and swaps it in, then deletes the old one. A gift that already shows what it should is left as
 * it is. Every part may fail alone: no name, no logo or no color each falls back on its own (card-composer), and a
 * company card that cannot be drawn becomes the generic one.
 */
interface ArtChoice {
  drawnFrom: string
  draw: () => Promise<ProcessedImage>
}

function readStoredState(job: ArtJob): BrandReadingState {
  return { outcome: job.brandOutcome, brand: job.brand, logo: job.brandLogo }
}

/** @returns what was read and, when the site did not answer, when to try again */
async function readBrand(job: ArtJob): Promise<{ reading: BrandReadingState, retrySeconds: number | null }> {
  const link = job.url!
  const findings = await extractBrand(link)
  const brand = { name: findings.name, palette: findings.palette, baseColor: findings.baseColor }
  const logo = findings.logo?.png ?? null
  await saveBrandReading(getDatabase(), job.giftId, { url: link, outcome: findings.outcome, brand, logo })
  logger.info('gift card site read', { giftId: job.giftId, outcome: findings.outcome, hasName: Boolean(brand.name), hasLogo: Boolean(logo), colors: brand.palette.length })
  const retrySeconds = findings.outcome === 'unreachable' ? pickRetryDelay(UNREACHABLE_RETRY_SECONDS, job.attempts) : null
  return { reading: { outcome: findings.outcome, brand, logo }, retrySeconds }
}

/** `_art/brand-<first half>-<second half>.webp` of the drawing's fingerprint (`brand:<32 hex>`). */
function buildBrandArtKey(drawnFrom: string): string {
  const hex = drawnFrom.slice('brand:'.length)
  return buildArtKey('gifts', `brand-${hex.slice(0, 16)}`, hex.slice(16, 32))
}

/**
 * A company card read from its site: drawn once per look (same name, colors and logo = same fingerprint) and kept,
 * so several gift cards of the same company, or the same gift drawn again, reuse the stored picture.
 */
async function drawBrandCard(reading: BrandReadingState & { brand: NonNullable<BrandReadingState['brand']> }, drawnFrom: string): Promise<ProcessedImage> {
  const key = buildBrandArtKey(drawnFrom)
  const stored = await readArtPicture('gifts', key)
  if (stored) return adoptDrawnPicture(stored)
  const svg = await composeBrandCard({ ...reading.brand, logo: reading.logo })
  const picture = await renderPicture(svg)
  await keepArtPicture('gifts', key, picture, (reading.brand.name ?? 'brand').slice(0, 120))
  return adoptDrawnPicture(picture)
}

async function chooseArt(job: ArtJob, reading: BrandReadingState, rules: ArtRules): Promise<ArtChoice> {
  if (job.kind === 'money') return { drawnFrom: `money:${await computeSharedFingerprint('money')}`, draw: () => drawSharedPicture('money') }
  const generic = { drawnFrom: `generic:${await computeSharedFingerprint('giftcard')}`, draw: () => drawSharedPicture('giftcard') }
  if (!isBrandAllowed(job, rules) || !hasBrandLook(reading)) return generic
  const drawnFrom = describeBrandFingerprint(await computeSharedFingerprint('giftcard'), await computeArtVersion(), reading.brand, reading.logo)
  return {
    drawnFrom,
    draw: () => drawBrandCard(reading, drawnFrom).catch((error: unknown) => {
      logger.warn('company card could not be drawn: generic card instead', { giftId: job.giftId, error: describeError(error) })
      return drawSharedPicture('giftcard')
    }),
  }
}

export async function drawArtJob(job: ArtJob, rules: ArtRules): Promise<void> {
  // A known company: drawn from the catalog (its site is not read, only its logo once per company)
  const catalogBrand = isBrandAllowed(job, rules) && rules.cardCatalog ? await findCatalogBrand(job.url) : null
  if (catalogBrand) {
    await drawFromCatalog(job, catalogBrand)
    return
  }
  const shouldRead = shouldReadBrand(job, rules)
  const { reading, retrySeconds } = shouldRead ? await readBrand(job) : { reading: readStoredState(job), retrySeconds: null }
  const choice = await chooseArt(job, reading, rules)
  const isCurrent = choice.drawnFrom === job.drawnFrom && job.photoId !== null
  if (!isCurrent) await attachPicture(job, await choice.draw())
  await finishArtJob(getDatabase(), job, { drawnFrom: choice.drawnFrom, artVersion: await computeArtVersion(), isDrawn: !isCurrent }, retrySeconds)
}
