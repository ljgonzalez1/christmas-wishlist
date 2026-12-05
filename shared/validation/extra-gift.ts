import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { EXTRA_GIFT_STATUSES } from '../constants/statuses'
import { PUBLIC_ID_PATTERN } from '../text/identifiers'
import { buildOptionalTextSchema, buildTextSchema, optionalMoneySchema, urlSchema, z } from './primitives'

/** A member of the app (by public id; their name is shown) or anybody else by name. */
const recipientMemberSchema = z.union([z.string().regex(PUBLIC_ID_PATTERN, message('validation.recipientMember')), z.null()]).optional()

interface ExtraRecipient {
  recipient?: string | null
  recipientPublicId?: string | null
}

function hasRecipient(gift: ExtraRecipient): boolean {
  return !!gift.recipientPublicId || !!gift.recipient
}

export const extraGiftCreateSchema = z.strictObject({
  recipient: buildOptionalTextSchema(80),
  recipientPublicId: recipientMemberSchema,
  name: buildTextSchema(120, 1),
  price: optionalMoneySchema,
  url: urlSchema,
  store: buildOptionalTextSchema(80),
  notes: buildOptionalTextSchema(1000, true),
  status: z.enum(EXTRA_GIFT_STATUSES).default('idea'),
}).refine(hasRecipient, { path: ['recipient'], message: message('validation.recipient') })
export type ExtraGiftCreate = z.infer<typeof extraGiftCreateSchema>

/** Sending recipientPublicId (or recipient) switches who the gift is for; null clears the member. */
export const extraGiftUpdateSchema = z.strictObject({
  recipient: buildOptionalTextSchema(80),
  recipientPublicId: recipientMemberSchema,
  name: buildTextSchema(120, 1).optional(),
  price: optionalMoneySchema,
  url: urlSchema,
  store: buildOptionalTextSchema(80),
  notes: buildOptionalTextSchema(1000, true),
  status: z.enum(EXTRA_GIFT_STATUSES).optional(),
})
export type ExtraGiftUpdate = z.infer<typeof extraGiftUpdateSchema>
