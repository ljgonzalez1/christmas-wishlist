import type { FieldMode } from '#shared/domain/gift-fields'
import { createHash } from 'node:crypto'
import type { ArtJob, StoredBrand } from './art-repository'
import type { BrandOutcome } from './brand/brand-extractor'

/** What the admin decides: company colors on or off, and whether gift cards have a link at all. */
export interface ArtRules {
  cardBranding: boolean
  /** Known companies are drawn from the catalog (off: their sites are read like any other) */
  cardCatalog: boolean
  linkMode: FieldMode
}

/** What the gift's company gave when its link was last read (or nothing yet). */
export interface BrandReadingState {
  outcome: BrandOutcome | null
  brand: StoredBrand | null
  logo: Buffer | null
}

/** Waits before reading again a site that did not answer: after the last one the generic card stays. */
export const UNREACHABLE_RETRY_SECONDS = [15 * 60, 60 * 60, 4 * 60 * 60] as const
/** Waits after a failure to draw or store (storage down…); then the job gives up until something queues it again. */
export const FAILURE_RETRY_SECONDS = [60, 5 * 60, 30 * 60, 2 * 60 * 60, 6 * 60 * 60] as const

/** Gift cards with a link take their company's look while the admin allows it; everything else is generic. */
export function isBrandAllowed(job: Pick<ArtJob, 'kind' | 'url'>, rules: ArtRules): boolean {
  return job.kind === 'giftcard' && rules.cardBranding && rules.linkMode !== 'off' && Boolean(job.url)
}

/** The site is read once per link; again when the link changed or the site did not answer last time. */
export function shouldReadBrand(job: ArtJob, rules: ArtRules): boolean {
  if (!isBrandAllowed(job, rules)) return false
  return job.brandUrl !== job.url || job.brandOutcome === null || job.brandOutcome === 'unreachable'
}

/** Whether what was read is worth a card of its own (a name, a logo or a color). */
export function hasBrandLook(reading: BrandReadingState): reading is BrandReadingState & { brand: StoredBrand } {
  return reading.outcome === 'found' && reading.brand !== null && Boolean(reading.brand.name || reading.brand.baseColor || reading.logo)
}

/** Fingerprint of a company card: the drawing it starts from, the version and everything taken from the site. */
export function describeBrandFingerprint(templateFingerprint: string, artVersion: string, brand: StoredBrand, logo: Buffer | null): string {
  const logoHash = logo ? createHash('sha256').update(logo).digest('hex') : null
  const source = JSON.stringify({ templateFingerprint, artVersion, name: brand.name, palette: brand.palette, baseColor: brand.baseColor, logo: logoHash })
  return `brand:${createHash('sha256').update(source).digest('hex').slice(0, 32)}`
}

/** The delay before the next try, or null when there are no tries left. */
export function pickRetryDelay(delays: readonly number[], attempts: number): number | null {
  return delays[attempts] ?? null
}
