import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { MAX_GIFT_PHOTOS } from '../constants/limits'
import { z } from './primitives'

/** A photo's id as the server makes them (16 random bytes, base64url). */
export const photoIdSchema = z.string().regex(/^[\w-]{16,64}$/, message('validation.photoOrder'))

/**
 * An item's photos in their new order: the first one becomes the main photo (the one the lists show). A photo of the
 * gift left out is removed; an empty list leaves the gift without photos (unless the admin requires one).
 */
export const giftPhotoOrderSchema = z.strictObject({
  order: z.array(photoIdSchema, { error: message('validation.photoOrder') })
    .max(MAX_GIFT_PHOTOS, message('validation.photoLimit'))
    .refine(order => new Set(order).size === order.length, message('validation.photoOrder')),
})
export type GiftPhotoOrder = z.infer<typeof giftPhotoOrderSchema>
