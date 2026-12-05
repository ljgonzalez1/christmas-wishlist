import type { PushSubscriptionInput } from '#shared/validation/push'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError } from '#server/core/errors/app-errors'
import { getSiteSettings } from '../settings/site-settings-service'
import { countSubscriptions, deleteSubscription, listSubscriptionsOf, saveSubscription } from './push-repository'
import { deliverPush } from './push-sender'

/** This browser receives the person's notices from now on (allowed only while the admin keeps push on). */
export async function subscribeToPush(userId: string, input: PushSubscriptionInput, userAgent: string | null): Promise<number> {
  if (!(await getSiteSettings()).pushEnabled) throw new ConflictError('errors.pushDisabled')
  await saveSubscription(getDatabase(), {
    id: crypto.randomUUID(), userId, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent: userAgent?.slice(0, 300) ?? null,
  })
  return await countSubscriptions(getDatabase(), userId)
}

export async function unsubscribeFromPush(userId: string, endpoint: string): Promise<void> {
  await deleteSubscription(getDatabase(), userId, endpoint)
}

/** A short "it works" notice to every browser of the person; how many received it. */
export async function sendTestPush(userId: string, message: { title: string, body: string }): Promise<number> {
  let delivered = 0
  for (const subscription of await listSubscriptionsOf(getDatabase(), [userId])) {
    if (await deliverPush(subscription, { ...message, url: '/', tag: 'ln-test' })) delivered++
  }
  return delivered
}
