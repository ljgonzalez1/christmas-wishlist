import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { emailSchema, z } from './primitives'

/** 16.9.0: a member's one invitation, and the link's token coming back from the sign-up page. */
export const invitationSendSchema = z.strictObject({ email: emailSchema })
export const invitationAcceptSchema = z.strictObject({ token: z.string().min(20, message('validation.invalid')).max(200, message('validation.invalid')).regex(/^[A-Za-z0-9_-]+$/, message('validation.invalid')) })
