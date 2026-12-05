import type { GiftPhotoRef } from '#shared/contracts/gift'
import { buildImageUrl } from '../images/image-url'
import type { GiftRecord } from './gift-types'

/**
 * An item's photos for the gallery, the main one first (public addresses since 16.12.0). Money and gift cards
 * have only their drawn picture (photoUrl), and nothing is listed while the admin hides photos.
 */
export function buildPhotoRefs(record: GiftRecord, mainPhotoId: string | null): GiftPhotoRef[] {
  if (record.kind !== 'item' || !mainPhotoId) return []
  const refs: GiftPhotoRef[] = []
  for (const id of [mainPhotoId, ...record.morePhotoIds]) {
    const url = buildImageUrl('gifts', record.ownerPublicId, id)
    if (url) refs.push({ id, url })
  }
  return refs
}
