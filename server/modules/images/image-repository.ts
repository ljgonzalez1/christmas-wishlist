import { convertToJsonValue, type QueryRunner } from '#server/core/database/connection'

export type ImageKind = 'gift' | 'avatar' | 'extra'
export type ImageSource = 'upload' | 'camera' | 'paste' | 'drop' | 'admin'

export interface CropArea {
  x: number
  y: number
  width: number
  height: number
  aspect?: string | null
  rotation?: number
}

export interface NewImage {
  id: string
  ownerId: string
  kind: ImageKind
  width: number
  height: number
  bytes: number
  sha256: string
  source: ImageSource | null
  originalFormat: string | null
  originalWidth: number | null
  originalHeight: number | null
  originalBytes: number | null
  takenAt: Date | null
  camera: string | null
  crop: CropArea | null
}

/** What serving a photo needs to know about it and its owner. */
export interface ServedImage {
  id: string
  kind: ImageKind
  ownerId: string
  ownerRole: string
  ownerStatus: string
  inUse: boolean
  sha256: string | null
  /** The smaller copies made so far (gift photos 64 … 1024, profile photos 16 and 64) and the stored photo's own size */
  variants: number[]
  width: number
  height: number
}

export async function insertImage(runner: QueryRunner, image: NewImage): Promise<void> {
  await runner`
    INSERT INTO images (id, user_id, kind, width, height, bytes, sha256, content_type, source, original_format,
                        original_width, original_height, original_bytes, taken_at, camera, crop)
    VALUES (${image.id}, ${image.ownerId}, ${image.kind}, ${image.width}, ${image.height}, ${image.bytes}, ${image.sha256},
            'image/webp', ${image.source}, ${image.originalFormat}, ${image.originalWidth}, ${image.originalHeight},
            ${image.originalBytes}, ${image.takenAt}, ${image.camera}, ${image.crop ? runner.json(convertToJsonValue(image.crop)) : null})`
}

export async function markImageInUse(runner: QueryRunner, imageId: string): Promise<void> {
  await runner`UPDATE images SET in_use = true WHERE id = ${imageId}`
}

/** The photo's kind (its bucket follows it), or null when there is no such row. */
export async function findImageKind(runner: QueryRunner, imageId: string): Promise<ImageKind | null> {
  const [row] = await runner<{ kind: ImageKind }[]>`SELECT kind FROM images WHERE id = ${imageId}`
  return row?.kind ?? null
}

/** Which of the given photo ids have a row (the housekeeping keeps those files). */
export async function listKnownImageIds(runner: QueryRunner, imageIds: readonly string[]): Promise<Set<string>> {
  if (!imageIds.length) return new Set()
  const rows = await runner<{ id: string }[]>`SELECT id FROM images WHERE id = ANY(${imageIds as string[]}::text[])`
  return new Set(rows.map(row => row.id))
}

export async function deleteImageRow(runner: QueryRunner, imageId: string): Promise<void> {
  await runner`DELETE FROM images WHERE id = ${imageId}`
}

/** `ownerRef`: the owner's account id (16.12.0 addresses) or public id (older addresses). */
export async function findServedImage(runner: QueryRunner, imageId: string, ownerRef: string): Promise<ServedImage | null> {
  const [row] = await runner<ServedImage[]>`
    SELECT image.id, image.kind, image.user_id AS owner_id, owner.role AS owner_role,
           owner.status AS owner_status, image.in_use, image.sha256, image.variants, image.width, image.height
      FROM images image JOIN users owner ON owner.id = image.user_id
     WHERE image.id = ${imageId} AND (owner.public_id = ${ownerRef} OR owner.id::text = ${ownerRef})`
  return row ?? null
}

/** Photos never attached to anything (abandoned uploads), older than the given age. */
export async function listOrphanImages(runner: QueryRunner, olderThanHours: number, limit: number): Promise<{ id: string, ownerId: string }[]> {
  return await runner<{ id: string, ownerId: string }[]>`
    SELECT image.id, image.user_id AS owner_id FROM images image
     WHERE image.in_use = false AND image.created_at < now() - make_interval(hours => ${olderThanHours})
     ORDER BY image.created_at LIMIT ${limit}`
}

export async function listImageIdsOfOwner(runner: QueryRunner, ownerId: string): Promise<string[]> {
  const rows = await runner<{ id: string }[]>`SELECT id FROM images WHERE user_id = ${ownerId}`
  return rows.map(row => row.id)
}
