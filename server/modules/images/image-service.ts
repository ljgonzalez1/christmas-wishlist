import type { PhotoMetadata } from '#shared/validation/photo'
import { getDatabase, type QueryRunner } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { computeSha256 } from '#server/core/security/tokens'
import { ALL_VARIANT_SIDES } from '#shared/media/photo-tiers'
import { buildPhotoKey, buildVariantKey } from '../storage/file-keys'
import { deleteStoredFile, writeStoredFile } from '../storage/file-store'
import { selectImageBucket } from '../storage/storage-config'
import type { ProcessedImage } from './image-processing'
import { deleteImageRow, findImageKind, insertImage, type ImageKind, type ImageSource, type NewImage } from './image-repository'
import { makeVariantsSafely } from './image-variants'
import { forgetPhotoPreview } from './photo-previews'

/** The account a photo belongs to (objects are stored under its id). */
export interface ImageOwner {
  id: string
}

export interface ImageUpload {
  imageId: string
  kind: ImageKind
  image: ProcessedImage
  metadata: PhotoMetadata | null
  /** Set when the admin uploads on someone's behalf */
  source?: ImageSource
}

function parseClientDate(raw: string | null | undefined): Date | null {
  if (!raw) return null
  const date = new Date(raw.replace(/^(\d{4}):(\d{2}):(\d{2}) /, '$1-$2-$3T'))
  return Number.isNaN(date.getTime()) ? null : date
}

/** The browser saw the real original; the server only sees the re-encoded upload, so the browser's facts win. */
function describeUpload(owner: ImageOwner, upload: ImageUpload): NewImage {
  const original = upload.image.original
  const reported = upload.metadata?.original ?? null
  return {
    id: upload.imageId,
    ownerId: owner.id,
    kind: upload.kind,
    width: upload.image.width,
    height: upload.image.height,
    bytes: upload.image.data.length,
    sha256: computeSha256(upload.image.data),
    source: upload.source ?? upload.metadata?.source ?? null,
    originalFormat: (reported?.type ?? original.format).slice(0, 20),
    originalWidth: reported?.width ?? original.width,
    originalHeight: reported?.height ?? original.height,
    originalBytes: reported?.bytes ?? original.bytes,
    takenAt: parseClientDate(reported?.takenAt) ?? original.takenAt,
    camera: (reported?.camera ?? original.camera)?.slice(0, 120) ?? null,
    crop: upload.metadata?.crop ?? null,
  }
}

/**
 * Uploads the photo and records it (not in use until something points at it). Its smaller copies (64, 128, 256, 512, 1024)
 * are made right after, without making the upload wait: until they exist the photo itself serves every size.
 */
export async function storeImage(owner: ImageOwner, upload: ImageUpload, runner: QueryRunner = getDatabase()): Promise<void> {
  const bucket = selectImageBucket(upload.kind)
  await writeStoredFile(bucket, buildPhotoKey(bucket, owner.id, upload.imageId), upload.image.data)
  await insertImage(runner, describeUpload(owner, upload))
  void makeVariantsSafely({ id: upload.imageId, ownerId: owner.id, kind: upload.kind }, upload.image.data)
}

/**
 * Deletes a photo from its bucket (profiles or gifts, by its kind; both when the row is already gone). A storage
 * failure is only logged: the housekeeping removes leftovers later.
 */
export async function removeImage(ownerId: string, imageId: string | null): Promise<void> {
  if (!imageId) return
  try {
    const kind = await findImageKind(getDatabase(), imageId)
    const buckets = kind ? [selectImageBucket(kind)] : (['profiles', 'gifts'] as const)
    for (const bucket of buckets) {
      await deleteStoredFile(bucket, buildPhotoKey(bucket, ownerId, imageId))
      // Its smaller copies go with it (a copy that was never made is simply not there)
      for (const side of ALL_VARIANT_SIDES) await deleteStoredFile(bucket, buildVariantKey(bucket, ownerId, imageId, side))
    }
  }
  catch (error) {
    logger.warn('photo object could not be deleted', { imageId, error: describeError(error) })
  }
  await deleteImageRow(getDatabase(), imageId)
  forgetPhotoPreview(imageId)
}
