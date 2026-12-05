import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { MAX_SPLIT_PARTICIPANTS } from '../constants/limits'
import { SPLIT_DEFAULT_DAYS, SPLIT_MAX_DAYS } from '../domain/split-expiry'
import { isPublicId } from '../text/identifiers'
import { basisPointsSchema, buildOptionalTextSchema, tokenSchema, z } from './primitives'

/** A registered person's public id (picked by photo and name): e-mail addresses never leave the server. */
const inviteeSchema = z.string().max(64).refine(isPublicId, message('errors.personMissing'))

export const splitInvitationSchema = z.strictObject({
  invitees: z.array(inviteeSchema).min(1, message('validation.required')).max(MAX_SPLIT_PARTICIPANTS),
  suggestedBasisPoints: basisPointsSchema.nullish(),
  expiresInDays: z.number().int().min(1, message('errors.splitExpiryDays')).max(SPLIT_MAX_DAYS, message('errors.splitExpiryDays')).default(SPLIT_DEFAULT_DAYS),
  message: buildOptionalTextSchema(300, true),
})
export type SplitInvitationRequest = z.infer<typeof splitInvitationSchema>

/** Accepting needs the share this person covers; the server checks the total never exceeds 100 %. */
export const splitResponseSchema = z.strictObject({ token: tokenSchema, action: z.enum(['accept', 'reject']), shareBasisPoints: basisPointsSchema.optional() })
export const splitAppResponseSchema = z.strictObject({ action: z.enum(['accept', 'reject']), shareBasisPoints: basisPointsSchema.optional() })
export const splitShareUpdateSchema = z.strictObject({ shareBasisPoints: basisPointsSchema })
