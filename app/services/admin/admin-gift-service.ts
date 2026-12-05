import type { AdminGiftPerspective, AdminGiftRow, AdminGiftView } from '#shared/contracts/admin-gifts'
import type { ItemList } from '#shared/contracts/common'
import type { Gift, GiftPhotoAdded } from '#shared/contracts/gift'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'
import type { GiftUpdateRequest } from '../family/gift-service'

/** Every gift of every member (16.6): the admin's list, previews and edits made for the owner. */
export interface AdminGiftService {
  listGifts(): Promise<ItemList<AdminGiftRow>>
  fetchGiftView(giftId: string, perspective: AdminGiftPerspective): Promise<AdminGiftView>
  updateGift(giftId: string, changes: GiftUpdateRequest): Promise<Gift>
  addGiftPhoto(giftId: string, photo: ImageUpload): Promise<GiftPhotoAdded>
  sortGiftPhotos(giftId: string, order: string[]): Promise<Gift>
}

function buildPath(giftId: string, suffix = ''): string {
  return `/admin/gifts/${encodeURIComponent(giftId)}${suffix}`
}

export function createAdminGiftService(api: ApiClient): AdminGiftService {
  return {
    listGifts: () => api.get<ItemList<AdminGiftRow>>('/admin/gifts'),
    fetchGiftView: (giftId, perspective) => api.get<AdminGiftView>(buildPath(giftId), { as: perspective }),
    updateGift: (giftId, changes) => api.patch<Gift>(buildPath(giftId), changes),
    addGiftPhoto: (giftId, photo) => api.post<GiftPhotoAdded>(buildPath(giftId, '/photos'), buildMultipartBody({}, 'photo', photo)),
    sortGiftPhotos: (giftId, order) => api.put<Gift>(buildPath(giftId, '/photos'), { order }),
  }
}
