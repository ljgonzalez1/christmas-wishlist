import { SHARP_WEBP_OPTIONS } from '#shared/config/webp'
import { listAvatarVariantSides, listVariantSides, PHOTO_VARIANT_SIDES, type VariantSide } from '#shared/media/photo-tiers'
import sharp from 'sharp'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { buildPhotoKey, buildVariantKey } from '../storage/file-keys'
import { rememberPhotoPreview } from './photo-previews'
import { readStoredFile, writeStoredFile } from '../storage/file-store'
import { selectImageBucket } from '../storage/storage-config'
import { readWebpSize } from './image-format'
import { configureImageDecoders } from './image-processing'
import { runImageWork } from './image-work'

/**
 * The copies of a photo in the sizes of shared/media/photo-tiers: made when it is uploaded, and in the background for
 * the photos saved before or missing a size (one at a time; the photo itself is served meanwhile). Each copy keeps the
 * photo's proportions; a gift photo smaller than a size is stretched up to it, a profile photo never (it gets its
 * 16 and 64 px copies). 16.11.2: a gift photo also gets its tiny preview (about 20 px, base64url WebP, kept in the
 * database and in memory: photo-previews), made from its 64 px copy.
 */
export interface VariantSource {
  id: string
  ownerId: string
  kind: 'gift' | 'avatar' | 'extra'
  /** Copies already made (16.10.2: an older photo only gets its new 64 and 128 px copies) */
  made?: readonly number[]
}

const MAX_ATTEMPTS = 5
/** The copy a preview is made from, and the preview's longest side */
const PREVIEW_SOURCE_SIDE = 64
const PREVIEW_SIDE = 20
/** Photos needing real copies, per round; photos only missing their preview are cheap and go many at a time */
const HEAVY_PER_ROUND = 20
const PENDING_PER_ROUND = 200

/** Gift photos (and extra gifts' photos) are stretched up to every size; profile photos are not. */
function canStretch(kind: VariantSource['kind']): boolean {
  return kind !== 'avatar'
}

async function renderVariant(data: Buffer, side: VariantSide, isStretched: boolean): Promise<Buffer> {
  return await runImageWork(() => sharp(data, { failOn: 'error', animated: false })
    .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: !isStretched, kernel: 'lanczos3' })
    .webp(SHARP_WEBP_OPTIONS)
    .toBuffer())
}

/** 16.11.2: the tiny preview (base64url WebP), or null when it would not be tiny. */
async function renderPreview(data: Buffer): Promise<string | null> {
  const preview = await runImageWork(() => sharp(data, { failOn: 'error', animated: false })
    .resize({ width: PREVIEW_SIDE, height: PREVIEW_SIDE, fit: 'inside', kernel: 'lanczos3' })
    .webp({ quality: 40, effort: 6 })
    .toBuffer())
  const encoded = preview.toString('base64url')
  return encoded.length <= 2000 ? encoded : null
}

export interface VariantResult {
  sides: VariantSide[]
  /** 16.11.2: gift photos only */
  preview: string | null
}

/** Writes every copy a photo needs and does not have yet, and its preview; returns every side it has then. */
export async function writeVariants(source: VariantSource, data: Buffer): Promise<VariantResult> {
  configureImageDecoders()
  const size = readWebpSize(data)
  if (!size) throw new Error('not a WebP photo')
  const bucket = selectImageBucket(source.kind)
  const isStretched = canStretch(source.kind)
  const sides: VariantSide[] = isStretched ? listVariantSides(size.width, size.height, true) : listAvatarVariantSides(size.width, size.height)
  const made = new Set(source.made ?? [])
  let previewSource: Buffer = data
  for (const side of sides) {
    if (made.has(side)) continue
    const copy = await renderVariant(data, side, isStretched)
    await writeStoredFile(bucket, buildVariantKey(bucket, source.ownerId, source.id, side), copy)
    if (side === PREVIEW_SOURCE_SIDE) previewSource = copy
  }
  return { sides, preview: isStretched ? await renderPreview(previewSource) : null }
}

export async function recordVariants(imageId: string, result: VariantResult): Promise<void> {
  const runner = getDatabase()
  await runner`UPDATE images SET variants = ${result.sides as number[]}::smallint[], variants_done_at = now(), preview = COALESCE(${result.preview}, preview) WHERE id = ${imageId}`
  rememberPhotoPreview(imageId, result.preview)
}

/** The photo's copies (a failure is logged and left to the background job). */
export async function makeVariantsSafely(source: VariantSource, data: Buffer): Promise<void> {
  try {
    await recordVariants(source.id, await writeVariants(source, data))
  }
  catch (error) {
    logger.warn('smaller copies of a photo not made yet (the background job retries)', { imageId: source.id, error: describeError(error) })
  }
}

interface PendingImage extends VariantSource {
  attempts: number
}

/** Photos without their copies yet (oldest first), at most `limit`. */
async function listPendingImages(limit: number): Promise<PendingImage[]> {
  const runner = getDatabase()
  return await runner<PendingImage[]>`
    SELECT id, user_id AS owner_id, kind, variants AS made, variants_attempts AS attempts FROM images
     WHERE variants_done_at IS NULL AND variants_attempts < ${MAX_ATTEMPTS}
     ORDER BY created_at LIMIT ${limit}`
}

/** 16.11.2: a gift photo with every copy made already only needs its preview, made from its 64 px copy. */
function isPreviewOnly(image: PendingImage): boolean {
  return canStretch(image.kind) && PHOTO_VARIANT_SIDES.every(side => image.made?.includes(side))
}

async function makePreviewOnly(image: PendingImage): Promise<void> {
  const bucket = selectImageBucket(image.kind)
  const copy = await readStoredFile(bucket, buildVariantKey(bucket, image.ownerId, image.id, PREVIEW_SOURCE_SIDE))
  if (!copy) throw new Error('64 px copy missing')
  await recordVariants(image.id, { sides: [...(image.made ?? [])] as VariantSide[], preview: await renderPreview(copy) })
}

async function makeEverything(image: PendingImage): Promise<void> {
  const bucket = selectImageBucket(image.kind)
  const data = await readStoredFile(bucket, buildPhotoKey(bucket, image.ownerId, image.id))
  if (!data) throw new Error('photo file missing')
  await recordVariants(image.id, await writeVariants(image, data))
}

/**
 * One round of the background job: the next photos without copies (photos saved by an older release, missing a size
 * after an upgrade, or whose copies failed at upload) — at most `heavyLimit` that need real copies, and (16.11.2) many
 * more that only need their preview. Returns how many were done.
 */
export async function makePendingVariants(heavyLimit = HEAVY_PER_ROUND): Promise<number> {
  let done = 0
  let heavy = 0
  for (const image of await listPendingImages(PENDING_PER_ROUND)) {
    const isLight = isPreviewOnly(image)
    if (!isLight && heavy >= heavyLimit) continue
    if (!isLight) heavy++
    try {
      await (isLight ? makePreviewOnly(image) : makeEverything(image))
      done++
    }
    catch (error) {
      await getDatabase()`UPDATE images SET variants_attempts = variants_attempts + 1 WHERE id = ${image.id}`
      if (image.attempts + 1 >= MAX_ATTEMPTS) logger.warn('smaller copies of a photo given up (its photo still serves every size)', { imageId: image.id, error: describeError(error) })
    }
  }
  if (done) logger.info('smaller copies of photos made', { photos: done })
  return done
}
