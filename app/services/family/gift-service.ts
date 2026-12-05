import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { Gift, GiftPhotoAdded } from '#shared/contracts/gift'
import type { z } from '#shared/validation/primitives'
import type { GiftScope, GiftSortOrder, giftCreateSchema, giftUpdateSchema } from '#shared/validation/gift'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'

export type GiftCreateRequest = z.input<typeof giftCreateSchema>
export type GiftUpdateRequest = z.input<typeof giftUpdateSchema>

/** Filters of the gift search (all optional; the server applies its defaults). */
export interface GiftSearch {
  /** Owner's public id */
  owner?: string
  search?: string | null
  categoryId?: number
  maxPrice?: number
  sort?: GiftSortOrder
  scope?: GiftScope
  /** Only the options of one group */
  group?: string
}

/** Wish-list gifts: the owner edits them; everybody else only sees what the owner may know. */
export interface GiftService {
  searchGifts(search: GiftSearch): Promise<ItemList<Gift>>
  fetchGift(giftId: string): Promise<Gift>
  /** The photo may be missing when the admin made it optional; 16.10.3: the same key for the same gift sent again */
  createGift(request: GiftCreateRequest, photo: ImageUpload | null, requestKey?: string): Promise<Gift>
  /** Only the fields that changed */
  updateGift(giftId: string, changes: GiftUpdateRequest): Promise<Gift>
  replaceGiftPhoto(giftId: string, photo: ImageUpload): Promise<Gift>
  /** One more photo of an item, after the others (up to 7 with the main one) */
  addGiftPhoto(giftId: string, photo: ImageUpload): Promise<GiftPhotoAdded>
  /** The item's photos in a new order (ids): the first is the main one, the ones left out are deleted */
  sortGiftPhotos(giftId: string, order: string[]): Promise<Gift>
  deleteGift(giftId: string): Promise<ActionResult>
  /** Changes whenever the server finished drawing a money or gift card picture */
  fetchArtVersion(): Promise<{ version: string }>
  /** 16.9.0: kept without these recommended fields (the reminder never comes again for this gift) */
  markRecommendationsSeen(giftId: string, fields: string[]): Promise<{ ok: true }>
}

function buildGiftPath(giftId: string, suffix = ''): string {
  return `/gifts/${encodeURIComponent(giftId)}${suffix}`
}

export function createGiftService(api: ApiClient): GiftService {
  return {
    searchGifts: search => api.get<ItemList<Gift>>('/gifts', { ...search }),
    fetchGift: giftId => api.get<Gift>(buildGiftPath(giftId)),
    createGift: (request, photo, requestKey) => api.post<Gift>('/gifts', buildMultipartBody(request, 'photo', photo), { requestKey }),
    updateGift: (giftId, changes) => api.patch<Gift>(buildGiftPath(giftId), changes),
    replaceGiftPhoto: (giftId, photo) => api.put<Gift>(buildGiftPath(giftId, '/photo'), buildMultipartBody({}, 'photo', photo)),
    addGiftPhoto: (giftId, photo) => api.post<GiftPhotoAdded>(buildGiftPath(giftId, '/photos'), buildMultipartBody({}, 'photo', photo)),
    sortGiftPhotos: (giftId, order) => api.put<Gift>(buildGiftPath(giftId, '/photos'), { order }),
    deleteGift: giftId => api.delete<ActionResult>(buildGiftPath(giftId)),
    fetchArtVersion: () => api.get<{ version: string }>('/gifts/art-version'),
    markRecommendationsSeen: (giftId, fields) => api.post<{ ok: true }>(buildGiftPath(giftId, '/recommendations-seen'), { fields }),
  }
}
