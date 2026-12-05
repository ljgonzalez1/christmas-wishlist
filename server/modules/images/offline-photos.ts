import { FIRST_PHOTO_TIER, listAvatarTierUrls, listPhotoTierUrls, PHOTO_VARIANT_SIDES } from '#shared/media/photo-tiers'
import type { OfflinePhotoList } from '#shared/contracts/media'
import { getDatabase } from '#server/core/database/connection'
import type { AuthContext } from '../auth/auth-context'
import { selectImageBucket } from '../storage/storage-config'
import { buildImageFileUrl } from './image-url'

/**
 * Every photo this person may see, for the installed app to keep on the device whether it was opened or not (it then
 * works fast and offline): their own photos, the avatars of the active members and the photos of the gifts they can
 * see (same rules as serving a photo). Small sizes first, so a full device still keeps every list's pictures.
 * 16.13.0: every size, the whole photo too (last: every photo's small sizes are kept before any whole one), so the
 * site works offline with every view, the zoom included; the device's space budget still stops it in time. (16.11.1
 * had left the whole photo out because, with the copies missing since 16.10.2, every size WAS the whole photo.)
 */
const MAX_PHOTOS = 3000
/** One group per size (the copies, then the whole photo), smallest first */
const TIER_GROUPS = PHOTO_VARIANT_SIDES.length + 1

interface VisibleImage {
  id: string
  ownerPublicId: string
  kind: 'gift' | 'avatar' | 'extra'
}

async function listVisibleImages(auth: AuthContext): Promise<VisibleImage[]> {
  const runner = getDatabase()
  const viewerId = auth.account.id
  const isMember = auth.account.role === 'user'
  return await runner<VisibleImage[]>`
    SELECT image.id, owner.public_id AS owner_public_id, image.kind
      FROM images image JOIN users owner ON owner.id = image.user_id
     WHERE image.user_id = ${viewerId}
        OR (image.in_use AND image.kind = 'avatar' AND owner.role = 'user' AND owner.status = 'active')
        OR (${isMember} AND image.in_use AND image.kind = 'gift' AND owner.status = 'active' AND EXISTS (
              SELECT 1 FROM gifts gift LEFT JOIN gift_reservations reservation ON reservation.gift_id = gift.id
               WHERE (gift.photo_id = image.id OR EXISTS (SELECT 1 FROM gift_photos more WHERE more.gift_id = gift.id AND more.image_id = image.id))
                 AND NOT gift.received AND (
                 gift.withdrawn_at IS NULL OR reservation.reserver_id = ${viewerId}
                 OR EXISTS (SELECT 1 FROM split_invitations share WHERE share.gift_id = gift.id AND share.invitee_user_id = ${viewerId} AND share.status = 'accepted'))))
     ORDER BY image.created_at DESC
     LIMIT ${MAX_PHOTOS}`
}

export async function listOfflinePhotos(auth: AuthContext): Promise<OfflinePhotoList> {
  const images = await listVisibleImages(auth)
  const byTier: string[][] = Array.from({ length: TIER_GROUPS }, () => [])
  for (const image of images) {
    // The pages' addresses carry the preview; the list of files to keep does not need it
    const url = buildImageFileUrl(selectImageBucket(image.kind), image.ownerPublicId, image.id)
    if (!url) continue
    // Profile photos: 16 px, 64 px and the photo (256); gift photos: 64, 128, 256, 512, 1024 and the photo (16.13.0)
    const tiers = image.kind === 'avatar' ? listAvatarTierUrls(url) : listPhotoTierUrls(url, FIRST_PHOTO_TIER, 'full')
    tiers.forEach((tierUrl, index) => byTier[Math.min(index, TIER_GROUPS - 1)]!.push(tierUrl))
  }
  return { urls: byTier.flat(), generatedAt: new Date().toISOString() }
}
