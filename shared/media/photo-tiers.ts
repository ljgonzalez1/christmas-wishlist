/**
 * Every photo in several sizes, never distorted. Addresses: "<…>/<image>.webp" (the photo) and "<…>/<image>.512.webp"
 * (a copy), with the same signed token.
 * Gift photos: copies fitting 64, 128, 256, 512 and 1024 px a side (64 and 128 since 16.10.2), and the stored photo
 * itself (fitting 4096); a photo smaller than a size is stretched up to it (16.3: every copy exists). Each view climbs
 * from a small size to its own, one layer over the other (components/ui/PhotoLayers):
 *   - lists: 64, 128, 256;
 *   - a gift's details: 64 … 1024;
 *   - zoom: 64 … 1024 and the whole photo (4096).
 * 16.11.0: every view climbs from 64 px, also when the device already has a larger size (it then goes fast). 16.11.1:
 * the device keeps the copies in the background (up to 1024 px); the whole photo only once it was zoomed. 16.11.2:
 * below them all, the photo's tiny preview, carried by its address (no download at all).
 * Profile photos (256 × 256): copies of 16 and 64 px (16.4); a page shows 16 at once, then 64, then the photo (256).
 */
export const PHOTO_VARIANT_SIDES = [64, 128, 256, 512, 1024] as const
export const AVATAR_VARIANT_SIDES = [16, 64] as const
/** Every copy size any photo may have (what the database accepts and a photo address may ask for), smallest first */
export const ALL_VARIANT_SIDES = [16, 64, 128, 256, 512, 1024] as const
export type PhotoVariantSide = typeof PHOTO_VARIANT_SIDES[number]
export type AvatarVariantSide = typeof AVATAR_VARIANT_SIDES[number]
export type VariantSide = typeof ALL_VARIANT_SIDES[number]
export type PhotoTier = PhotoVariantSide | 'full'
export type AvatarTier = AvatarVariantSide | 'full'
/** The size a list shows; a gift's details; the smallest one every view starts from */
export const LIST_PHOTO_TIER: PhotoTier = 256
export const DETAIL_PHOTO_TIER: PhotoTier = 1024
export const FIRST_PHOTO_TIER: PhotoTier = 64

/** The copies to make for a gift photo of this size: every one when it may be stretched, else only the smaller ones. */
export function listVariantSides(width: number, height: number, canStretch = false): PhotoVariantSide[] {
  const longest = Math.max(width, height)
  return PHOTO_VARIANT_SIDES.filter(side => canStretch || side < longest)
}

/** The copies of a profile photo: the small sizes below its own (never enlarged). */
export function listAvatarVariantSides(width: number, height: number): AvatarVariantSide[] {
  const longest = Math.max(width, height)
  return AVATAR_VARIANT_SIDES.filter(side => side < longest)
}

const PHOTO_ADDRESS = /^(.*\/[A-Za-z0-9_-]{16,64})\.webp(\?.*)?$/
/** 16.11.2: a gift photo's address may end with its tiny preview (base64url WebP) after this mark */
export const PHOTO_PREVIEW_MARK = '#lp='
const PREVIEW_PATTERN = /^[A-Za-z0-9_-]{8,2000}$/

export interface PhotoAddress {
  /** The address itself (what is downloaded) */
  address: string
  /** The preview as a data: URL, shown at once (null without one) */
  preview: string | null
}

/** Splits "…/abc.webp?t=x#lp=…" into the address and its preview (never downloaded: it is already here). */
export function splitPhotoAddress(url: string): PhotoAddress {
  const at = url.indexOf(PHOTO_PREVIEW_MARK)
  if (at < 0) return { address: url, preview: null }
  const encoded = url.slice(at + PHOTO_PREVIEW_MARK.length)
  if (!PREVIEW_PATTERN.test(encoded)) return { address: url.slice(0, at), preview: null }
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
  return { address: url.slice(0, at), preview: `data:image/webp;base64,${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}` }
}

/** The address of one size of a photo ("…/abc.webp?t=x" → "…/abc.512.webp?t=x"); other pictures stay as they are. */
export function buildPhotoTierUrl(url: string, tier: PhotoTier | AvatarTier): string {
  const { address } = splitPhotoAddress(url)
  if (tier === 'full') return address
  const match = PHOTO_ADDRESS.exec(address)
  return match ? `${match[1]}.${tier}.webp${match[2] ?? ''}` : address
}

/** The addresses from one size up to another, smallest first (the pictures that are not photos: just one). */
export function listPhotoTierUrls(url: string, from: PhotoTier, to: PhotoTier): string[] {
  const order: PhotoTier[] = [...PHOTO_VARIANT_SIDES, 'full']
  const tiers = order.slice(order.indexOf(from), order.indexOf(to) + 1)
  return [...new Set(tiers.map(tier => buildPhotoTierUrl(url, tier)))]
}

/** A profile photo's addresses, smallest first: 16 px, 64 px, then the photo (a default picture: just itself). */
export function listAvatarTierUrls(url: string): string[] {
  const tiers: AvatarTier[] = [...AVATAR_VARIANT_SIDES, 'full']
  return [...new Set(tiers.map(tier => buildPhotoTierUrl(url, tier)))]
}
