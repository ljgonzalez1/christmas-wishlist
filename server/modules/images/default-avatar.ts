import { SHARP_WEBP_OPTIONS } from '#shared/config/webp'
import { AVATAR_SIDE } from '#shared/constants/limits'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { computeSha256, createImageId } from '#server/core/security/tokens'
import { listAccountsWithoutAvatar, updateAvatar } from '../accounts/account-repository'
import { keepArtPicture, readArtPicture } from '../card-art/art-store'
import { buildArtKey } from '../storage/file-keys'
import { adoptDrawnPicture, renderVectorAvatar, type ProcessedImage } from './image-processing'
import { markImageInUse } from './image-repository'
import { decodeWithVectorLoader } from './vector-loader'
import { storeImage, type ImageOwner } from './image-service'

/**
 * Nobody has to upload a photo: an account without one gets the site's default picture, rendered from its SVG to the
 * same WebP an upload produces and stored like any avatar (same table, storage, size and caching). That covers sign-up
 * without a photo, accounts made by the admin or the setup, and removing one's photo. The SVG is rasterized ONCE: the
 * WebP is kept in the file store under the SVG's fingerprint (`_art/avatar-account-…`) and reused after restarts.
 */
const DEFAULT_AVATAR_ASSET = 'site:avatar-default.svg'
const SWEEP_BATCH = 50
const RENDER_VERSION = 'avatar-1'
let rendering: Promise<ProcessedImage> | null = null

async function readDefaultSvg(): Promise<Buffer> {
  const raw = await useStorage('assets:server').getItemRaw(DEFAULT_AVATAR_ASSET)
  if (typeof raw === 'string') return Buffer.from(raw, 'utf8')
  if (raw instanceof Uint8Array) return Buffer.from(raw)
  throw new Error(`Missing server asset ${DEFAULT_AVATAR_ASSET}`)
}

function describeAvatar(webp: Buffer, svg: Buffer): ProcessedImage {
  const image = adoptDrawnPicture(webp)
  return { ...image, original: { ...image.original, format: 'svg', bytes: svg.length } }
}

async function drawDefaultAvatar(): Promise<ProcessedImage> {
  const svg = await readDefaultSvg()
  const fingerprint = computeSha256(Buffer.concat([svg, Buffer.from(`|${RENDER_VERSION}|${AVATAR_SIDE}|${SHARP_WEBP_OPTIONS.quality}`)])).slice(0, 16)
  const key = buildArtKey('profiles', 'avatar-account', fingerprint)
  const stored = await readArtPicture('profiles', key)
  if (stored) return describeAvatar(stored, svg)
  const rendered = await decodeWithVectorLoader(() => renderVectorAvatar(svg))
  await keepArtPicture('profiles', key, rendered.data, 'avatar-default').catch(error => logger.warn('default avatar not kept in the file store', { error: describeError(error) }))
  return rendered
}

function renderDefaultAvatar(): Promise<ProcessedImage> {
  rendering ??= drawDefaultAvatar().catch((error: unknown) => {
    rendering = null
    throw error
  })
  return rendering
}

/** Stores the default picture as this account's avatar. */
export async function assignDefaultAvatar(owner: ImageOwner): Promise<void> {
  const imageId = createImageId()
  await storeImage(owner, { imageId, kind: 'avatar', image: await renderDefaultAvatar(), metadata: null })
  await getDatabase().begin(async (transaction) => {
    await markImageInUse(transaction, imageId)
    await updateAvatar(transaction, owner.id, imageId)
  })
}

/** Same, but a failure (storage down) only logs: the periodic sweep tries again. */
export async function assignDefaultAvatarSafely(owner: ImageOwner): Promise<void> {
  await assignDefaultAvatar(owner).catch((error: unknown) => {
    logger.warn('default avatar not stored yet', { accountId: owner.id, error: describeError(error) })
  })
}

/** Start-up and every cleanup round: accounts still without a picture get the default one. */
export async function assignMissingDefaultAvatars(): Promise<number> {
  const accounts = await listAccountsWithoutAvatar(getDatabase(), SWEEP_BATCH)
  for (const account of accounts) await assignDefaultAvatar(account)
  return accounts.length
}
