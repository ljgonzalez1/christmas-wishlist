import { z } from './primitives'

const BASE64URL = /^[A-Za-z0-9_-]+$/

/** What PushManager.subscribe() returns (toJSON), minus what the server does not need. */
export const pushSubscriptionSchema = z.strictObject({
  endpoint: z.string().max(1000).refine(value => value.startsWith('https://'), 'validation.url'),
  expirationTime: z.number().nullable().optional(),
  keys: z.strictObject({
    p256dh: z.string().min(80).max(100).regex(BASE64URL),
    auth: z.string().min(16).max(32).regex(BASE64URL),
  }),
})
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>

export const pushUnsubscribeSchema = z.strictObject({ endpoint: z.string().max(1000) })
