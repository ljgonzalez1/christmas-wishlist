import type { PhotoMetadata } from '#shared/validation/photo'
import type { UploadedFile } from '#server/core/http/multipart-form'
import { createImageId } from '#server/core/security/tokens'
import { processGiftPhoto, type ProcessedImage } from '../images/image-processing'
import { storeImage, type ImageOwner } from '../images/image-service'
import { getSiteSettings } from '../settings/site-settings-service'

/** A photo the gift's owner sent and how it was taken (never GPS). */
export interface PhotoUpload {
  file: UploadedFile
  metadata: PhotoMetadata | null
}

/** A photo of a gift or an extra gift, checked against the admin's minimum (16.10.2) and kept fitting 4096 px. */
export async function processUploadedGiftPhoto(data: Buffer): Promise<ProcessedImage> {
  return await processGiftPhoto(data, (await getSiteSettings()).photoMinSide)
}

/** Checked, re-encoded and stored; not in use until a gift points at it. */
export async function storeGiftPhoto(owner: ImageOwner, upload: PhotoUpload): Promise<string> {
  const imageId = createImageId()
  await storeImage(owner, { imageId, kind: 'gift', image: await processUploadedGiftPhoto(upload.file.data), metadata: upload.metadata })
  return imageId
}
