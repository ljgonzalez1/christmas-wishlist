import type { QueryRunner } from '#server/core/database/connection'

/** The gift's main photo: the one every list shows (null: no photo). */
export async function updateGiftPhoto(runner: QueryRunner, giftId: string, photoId: string | null): Promise<void> {
  await runner`UPDATE gifts SET photo_id = ${photoId} WHERE id = ${giftId}`
}

/** One more photo after the others (position 1 is the first after the main one). */
export async function appendMorePhoto(runner: QueryRunner, giftId: string, imageId: string, position: number): Promise<void> {
  await runner`INSERT INTO gift_photos (gift_id, image_id, position) VALUES (${giftId}, ${imageId}, ${position})`
}

/**
 * The gift's other photos become exactly these, in this order. Deleting the previous rows releases their photos (a
 * trigger): the caller marks the ones that stay as in use again in the same transaction.
 */
export async function replaceMorePhotos(runner: QueryRunner, giftId: string, imageIds: readonly string[]): Promise<void> {
  await runner`DELETE FROM gift_photos WHERE gift_id = ${giftId}`
  if (!imageIds.length) return
  await runner`
    INSERT INTO gift_photos (gift_id, image_id, position)
    SELECT ${giftId}, photo.id, photo.position::smallint FROM unnest(${imageIds as string[]}::text[]) WITH ORDINALITY AS photo(id, position)`
}

export async function markImagesInUse(runner: QueryRunner, imageIds: readonly string[]): Promise<void> {
  if (!imageIds.length) return
  await runner`UPDATE images SET in_use = true WHERE id = ANY(${imageIds as string[]}::text[])`
}
