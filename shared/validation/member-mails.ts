import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { uuidSchema, z } from './primitives'

/** 16.9.0: the admin writes to one or several members (each one counted on their own). */
export const ADMIN_MAIL_SUBJECT_MAX = 150
export const ADMIN_MAIL_BODY_MAX = 5000

export const adminMailSchema = z.strictObject({
  userIds: z.array(uuidSchema).min(1, message('validation.mailRecipients')).max(500),
  subject: z.string().trim().min(1, message('validation.required')).max(ADMIN_MAIL_SUBJECT_MAX, message('validation.tooLong', { max: ADMIN_MAIL_SUBJECT_MAX }))
    .refine(value => !/[\r\n<>]/.test(value), message('validation.invalid')),
  body: z.string().trim().min(1, message('validation.required')).max(ADMIN_MAIL_BODY_MAX, message('validation.tooLong', { max: ADMIN_MAIL_BODY_MAX })),
})
export type AdminMailInput = z.infer<typeof adminMailSchema>
