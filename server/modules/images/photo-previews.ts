import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { isBackupGateActive } from '../backups/backup-gate'

/**
 * The tiny previews of gift photos (16.11.2): about 20 px of WebP each, kept in memory (a few hundred bytes per
 * photo) so every address of a photo the server writes can carry its preview (image-url) without asking the
 * database. Read at start-up and after a restore; a new one is added as soon as it is made (image-variants).
 */
const previews = new Map<string, string>()
/** Longer previews are not put in addresses (they stay well under the browsers' address limits) */
const MAX_PREVIEW_LENGTH = 1200

export function findPhotoPreview(imageId: string): string | null {
  return previews.get(imageId) ?? null
}

export function rememberPhotoPreview(imageId: string, preview: string | null): void {
  if (preview && preview.length <= MAX_PREVIEW_LENGTH) previews.set(imageId, preview)
}

export function forgetPhotoPreview(imageId: string): void {
  previews.delete(imageId)
}

/** Every preview made so far (start-up, after a restore). Never fatal: photos simply load without one. */
export async function loadPhotoPreviews(): Promise<void> {
  if (isBackupGateActive()) return
  try {
    const rows = await getDatabase()<{ id: string, preview: string }[]>`SELECT id, preview FROM images WHERE preview IS NOT NULL`
    previews.clear()
    for (const row of rows) rememberPhotoPreview(row.id, row.preview)
  }
  catch (error) {
    logger.warn('photo previews not read (photos load without them meanwhile)', { error: describeError(error) })
  }
}
