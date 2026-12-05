import type { GiftKind } from '#shared/constants/statuses'
import type { SiteSettings } from '../settings/site-settings'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { createImageId } from '#server/core/security/tokens'
import { storeImage, type ImageOwner } from '../images/image-service'
import { insertGiftArt, queueAllGiftCards, queueGiftArt, readArtVersion, type InitialArt } from './art-repository'
import { computeArtVersion, computeSharedFingerprint, findSharedPicture, type SharedPictureName } from './shared-pictures'
import { requestArtDrawing } from './art-worker'

/**
 * What the rest of the app asks of the pictures of money and gift cards. A new gift gets its kind's shared picture
 * right away when it is already drawn; the background job does everything else (the first drawing, a company's own
 * card) and swaps the picture in when it is ready.
 */
export interface KindPicture {
  photoId: string | null
  initial: InitialArt | null
}

const SHARED_PICTURE_OF: Partial<Record<GiftKind, SharedPictureName>> = { money: 'money', giftcard: 'giftcard' }
const DRAWN_FROM_PREFIX: Record<SharedPictureName, string> = { money: 'money', giftcard: 'generic' }

/** Money and gift cards always show a picture drawn by the server (never an uploaded one). */
export function hasKindPicture(kind: GiftKind): boolean {
  return SHARED_PICTURE_OF[kind] !== undefined
}

/** Stores the gift's copy of its kind's picture when that one is already drawn (null otherwise, and for items). */
export async function storeKindPicture(owner: ImageOwner, kind: GiftKind): Promise<KindPicture> {
  const name = SHARED_PICTURE_OF[kind]
  const image = name ? await findSharedPicture(name).catch(() => null) : null
  if (!name || !image) return { photoId: null, initial: null }
  const photoId = createImageId()
  await storeImage(owner, { imageId: photoId, kind: 'gift', image, metadata: null })
  const drawnFrom = `${DRAWN_FROM_PREFIX[name]}:${await computeSharedFingerprint(name)}`
  return { photoId, initial: { drawnFrom, artVersion: await computeArtVersion() } }
}

/** Inside the gift's creation: the job draws it when it has no picture yet, and a gift card with a link always. */
export async function recordNewGiftArt(runner: QueryRunner, giftId: string, kind: GiftKind, url: string | null, picture: KindPicture): Promise<void> {
  if (!hasKindPicture(kind)) return
  await insertGiftArt(runner, giftId, picture.initial, !picture.initial || (kind === 'giftcard' && Boolean(url)))
}

/** After a gift card's link changed (committed): its company is read again and the card drawn again. */
export async function queueChangedGiftCard(giftId: string): Promise<void> {
  await queueGiftArt(getDatabase(), giftId)
  requestArtDrawing()
}

/** After the admin saved settings: every gift card is drawn again when its company's look may have changed. */
export async function reactToArtSettings(before: SiteSettings, after: SiteSettings): Promise<void> {
  const hasChanged = before.cardBranding !== after.cardBranding || before.cardCatalog !== after.cardCatalog
    || (before.giftFieldModes.giftcard.link === 'off') !== (after.giftFieldModes.giftcard.link === 'off')
  if (!hasChanged) return
  const count = await queueAllGiftCards(getDatabase())
  logger.info('gift cards queued to be drawn again', { count, cardBranding: after.cardBranding, link: after.giftFieldModes.giftcard.link })
  requestArtDrawing()
}

/** Wakes the job after a commit (never fails the request that asked). */
export function wakeArtDrawing(): void {
  try {
    requestArtDrawing()
  }
  catch (error) {
    logger.warn('gift pictures: job not woken', { error: describeError(error) })
  }
}

export async function getArtVersion(): Promise<string> {
  return await readArtVersion(getDatabase())
}
