import { GIFT_PHOTO_MAX_SIDE } from '#shared/constants/limits'
import { getDatabase } from '#server/core/database/connection'
import { logger } from '#server/core/logging/logger'
import { buildPhotoKey, buildVariantKey } from '../storage/file-keys'
import { readStoredFile } from '../storage/file-store'
import { selectImageBucket } from '../storage/storage-config'
import { readWebpSize } from './image-format'
import { findServedImage, type ServedImage } from './image-repository'

/**
 * 16.12.0: a photo is served to anyone who has its address (its owner given as the account id, the storage's own
 * folder, or the public id of the addresses of before); null when it does not exist.
 */
export async function findStoredPhoto(ownerRef: string, imageId: string): Promise<ServedImage | null> {
  return await findServedImage(getDatabase(), imageId, ownerRef)
}

/**
 * The stored bytes, re-validated as a WebP of sane size (null when missing or altered). `side`: one of its smaller
 * copies (the caller checked that it exists).
 */
export async function readPhoto(image: ServedImage, side: number | null = null): Promise<Buffer | null> {
  const bucket = selectImageBucket(image.kind)
  const key = side ? buildVariantKey(bucket, image.ownerId, image.id, side) : buildPhotoKey(bucket, image.ownerId, image.id)
  const data = await readStoredFile(bucket, key)
  if (!data) return null
  const size = readWebpSize(data)
  if (!size || size.width > GIFT_PHOTO_MAX_SIDE || size.height > GIFT_PHOTO_MAX_SIDE) {
    logger.error('invalid photo file in storage', { imageId: image.id })
    return null
  }
  return data
}
