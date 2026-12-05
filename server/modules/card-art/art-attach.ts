import { getDatabase } from '#server/core/database/connection'
import { createImageId } from '#server/core/security/tokens'
import type { ProcessedImage } from '../images/image-processing'
import { removeImage, storeImage } from '../images/image-service'
import { swapGiftPicture, type ArtJob } from './art-repository'

/** Stores the gift's own copy and swaps it in; the previous picture (or the new one, if the gift is gone) is deleted. */
export async function attachPicture(job: ArtJob, image: ProcessedImage): Promise<void> {
  const imageId = createImageId()
  await storeImage({ id: job.ownerId }, { imageId, kind: 'gift', image, metadata: null })
  const previous = await getDatabase().begin(transaction => swapGiftPicture(transaction, job.giftId, job.kind, imageId))
  await removeImage(job.ownerId, previous === false ? imageId : previous)
}
