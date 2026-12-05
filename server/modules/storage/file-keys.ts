import type { BucketRole } from '#shared/contracts/infrastructure'
import { SITE_ASSET_NAME_PATTERN } from '../site-assets/bundled-site-assets'

/**
 * Keys inside each bucket, validated strictly (no path traversal):
 * - assets: the system's files by name ("icon-192.png"), the pictures drawn from its SVGs ("_derived/…") and the
 *   list of what the start-up copied ("_manifest.json");
 * - profiles: account photos under the owner's account id (it never changes, unlike the username), and the
 *   default account picture drawn once ("_art/avatar-account-…");
 * - gifts: gift photos under the owner's account id and the shared drawings ("_art/<name>-<fingerprint>.webp");
 * - app: e-mail web copies ("_mail/<expiry date>/…") and the admin's copies of the log ("_logs/<random uuid>.log").
 * "_probe/…" is the storage check's own small file, in every bucket.
 */
const PHOTO_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9_-]{16,64}\.webp$/
/**
 * A smaller copy of a photo (16, 64, 128, 256, 512 or 1024 px a side at most): "<owner id>/<image id>.<side>.webp".
 * 16.12.0: the 16, 64 and 128 px copies are accepted too (until then their keys were refused, so no copy of a newer
 * photo was ever saved and every size was answered with the whole photo).
 */
const VARIANT_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/([A-Za-z0-9_-]{16,64})\.(16|64|128|256|512|1024)\.webp$/
const MAIL_KEY_PATTERN = /^_mail\/\d{4}-\d{2}-\d{2}\/[0-9a-f]{64}\.html$/
/** Shared drawings: money, the generic gift card, one per company of the catalog, one per company read from a site */
const ART_KEY_PATTERN = /^_art\/[a-z][a-z0-9-]{2,60}-[0-9a-f]{16}\.webp$/
const DERIVED_KEY_PATTERN = /^_derived\/[a-z][a-z0-9-]{2,60}-[0-9a-f]{16}\.webp$/
/** A copy of the log: random uuid (v4) + the original file's kind */
const LOG_COPY_KEY_PATTERN = /^_logs\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:log|tar\.gz)$/
const PROBE_KEY_PATTERN = /^_probe\/[0-9a-f]{32}\.txt$/
/** What the start-up copied into the assets bucket (name → fingerprint), see site-assets/asset-sync */
const ASSET_MANIFEST_PATTERN = /^_manifest\.json$/
export type LogCopyExtension = 'log' | 'tar.gz'

const KEY_PATTERNS: Record<BucketRole, RegExp[]> = {
  assets: [SITE_ASSET_NAME_PATTERN, DERIVED_KEY_PATTERN, ASSET_MANIFEST_PATTERN, PROBE_KEY_PATTERN],
  profiles: [PHOTO_KEY_PATTERN, VARIANT_KEY_PATTERN, ART_KEY_PATTERN, PROBE_KEY_PATTERN],
  gifts: [PHOTO_KEY_PATTERN, VARIANT_KEY_PATTERN, ART_KEY_PATTERN, PROBE_KEY_PATTERN],
  app: [MAIL_KEY_PATTERN, LOG_COPY_KEY_PATTERN, PROBE_KEY_PATTERN],
}

export function isValidFileKey(role: BucketRole, key: string): boolean {
  return !key.includes('..') && KEY_PATTERNS[role].some(pattern => pattern.test(key))
}

export function isLogCopyKey(key: string): boolean {
  return LOG_COPY_KEY_PATTERN.test(key)
}

/** A photo or one of its smaller copies. */
export function isPhotoKey(key: string): boolean {
  return PHOTO_KEY_PATTERN.test(key) || VARIANT_KEY_PATTERN.test(key)
}

/** The image a photo key (or one of its copies) belongs to: "owner/abc.webp" and "owner/abc.512.webp" → "abc". */
export function readPhotoKeyImageId(key: string): string | null {
  if (PHOTO_KEY_PATTERN.test(key)) return key.slice(key.indexOf('/') + 1, -'.webp'.length)
  return VARIANT_KEY_PATTERN.exec(key)?.[1] ?? null
}

function assertValidKey(role: BucketRole, key: string): string {
  if (!isValidFileKey(role, key)) throw new Error(`Invalid file key for ${role}: ${key.slice(0, 100)}`)
  return key
}

export function buildPhotoKey(role: 'profiles' | 'gifts', ownerId: string, imageId: string): string {
  return assertValidKey(role, `${ownerId}/${imageId}.webp`)
}

/** A smaller copy of a photo, next to it. */
export function buildVariantKey(role: 'profiles' | 'gifts', ownerId: string, imageId: string, side: number): string {
  return assertValidKey(role, `${ownerId}/${imageId}.${side}.webp`)
}

export function buildMailCopyKey(expiresAt: Date, tokenHash: string): string {
  return assertValidKey('app', `_mail/${expiresAt.toISOString().slice(0, 10)}/${tokenHash}.html`)
}

/** A drawn picture ("giftcard", "money", "avatar-account") under the fingerprint of what it was drawn from. */
export function buildArtKey(role: 'profiles' | 'gifts', name: string, fingerprint: string): string {
  return assertValidKey(role, `_art/${name}-${fingerprint}.webp`)
}

/** A picture drawn from one of the system's SVGs ("gift-default.webp"), in the assets bucket. */
export function buildDerivedKey(name: string, fingerprint: string): string {
  return assertValidKey('assets', `_derived/${name}-${fingerprint}.webp`)
}

/** Where a published copy of the log lives (`uuid` from crypto.randomUUID). */
export function buildLogCopyKey(uuid: string, extension: LogCopyExtension): string {
  return assertValidKey('app', `_logs/${uuid}.${extension}`)
}

export function buildProbeKey(hex: string): string {
  return `_probe/${hex}.txt`
}
