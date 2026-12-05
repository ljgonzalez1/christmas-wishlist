import type { ActionResult, ItemList } from '#shared/contracts/common'
import type { ExtraGift } from '#shared/contracts/spending'
import type { z } from '#shared/validation/primitives'
import type { extraGiftCreateSchema, extraGiftUpdateSchema } from '#shared/validation/extra-gift'
import type { ApiClient } from '../api/api-client'
import { buildMultipartBody, type ImageUpload } from '../api/multipart-body'

export type ExtraGiftCreateRequest = z.input<typeof extraGiftCreateSchema>
export type ExtraGiftUpdateRequest = z.input<typeof extraGiftUpdateSchema>

/** Gifts for people outside the lists, tracked privately by the member who buys them. */
export interface ExtraGiftService {
  listExtraGifts(): Promise<ItemList<ExtraGift>>
  createExtraGift(request: ExtraGiftCreateRequest, photo: ImageUpload | null): Promise<ExtraGift>
  updateExtraGift(extraGiftId: string, request: ExtraGiftUpdateRequest): Promise<ExtraGift>
  replaceExtraGiftPhoto(extraGiftId: string, photo: ImageUpload): Promise<ExtraGift>
  deleteExtraGift(extraGiftId: string): Promise<ActionResult>
}

function buildExtraGiftPath(extraGiftId: string, suffix = ''): string {
  return `/extra-gifts/${encodeURIComponent(extraGiftId)}${suffix}`
}

export function createExtraGiftService(api: ApiClient): ExtraGiftService {
  return {
    listExtraGifts: () => api.get<ItemList<ExtraGift>>('/extra-gifts'),
    createExtraGift: (request, photo) => api.post<ExtraGift>('/extra-gifts', buildMultipartBody(request, 'photo', photo)),
    updateExtraGift: (extraGiftId, request) => api.patch<ExtraGift>(buildExtraGiftPath(extraGiftId), request),
    replaceExtraGiftPhoto: (extraGiftId, photo) => api.put<ExtraGift>(buildExtraGiftPath(extraGiftId, '/photo'), buildMultipartBody({}, 'photo', photo)),
    deleteExtraGift: extraGiftId => api.delete<ActionResult>(buildExtraGiftPath(extraGiftId)),
  }
}
