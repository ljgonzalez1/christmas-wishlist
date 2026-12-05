import type { QueryRunner } from '#server/core/database/connection'

export interface PushSubscriptionRecord {
  id: string
  userId: string
  endpoint: string
  p256dh: string
  auth: string
  locale: string | null
}

export interface ClaimedNotification {
  id: string
  userId: string
  kind: string
  giftName: string | null
  reason: string | null
}

/** A browser that accepted notifications (the same endpoint moves to whoever signs in on that browser now). */
export async function saveSubscription(runner: QueryRunner, record: { id: string, userId: string, endpoint: string, p256dh: string, auth: string, userAgent: string | null }): Promise<void> {
  await runner`
    INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent)
    VALUES (${record.id}, ${record.userId}, ${record.endpoint}, ${record.p256dh}, ${record.auth}, ${record.userAgent})
    ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
      user_agent = EXCLUDED.user_agent, failures = 0`
}

export async function deleteSubscription(runner: QueryRunner, userId: string, endpoint: string): Promise<void> {
  await runner`DELETE FROM push_subscriptions WHERE user_id = ${userId} AND endpoint = ${endpoint}`
}

export async function countSubscriptions(runner: QueryRunner, userId: string): Promise<number> {
  const [row] = await runner<{ count: number }[]>`SELECT count(*)::int AS count FROM push_subscriptions WHERE user_id = ${userId}`
  return row?.count ?? 0
}

export async function listSubscriptionsOf(runner: QueryRunner, userIds: readonly string[]): Promise<PushSubscriptionRecord[]> {
  if (userIds.length === 0) return []
  return await runner<PushSubscriptionRecord[]>`
    SELECT subscription.id, subscription.user_id, subscription.endpoint, subscription.p256dh, subscription.auth, settings.locale
      FROM push_subscriptions subscription
      JOIN users account ON account.id = subscription.user_id AND account.status = 'active'
      LEFT JOIN user_settings settings ON settings.user_id = subscription.user_id
     WHERE subscription.user_id = ANY(${userIds as string[]})`
}

/** Takes up to `limit` notices nobody sent yet (recent ones only); each is claimed by exactly one process. */
export async function claimUnsentNotifications(runner: QueryRunner, limit: number): Promise<ClaimedNotification[]> {
  return await runner<ClaimedNotification[]>`
    UPDATE notifications SET pushed_at = now()
     WHERE id IN (SELECT id FROM notifications WHERE pushed_at IS NULL ORDER BY created_at LIMIT ${limit} FOR UPDATE SKIP LOCKED)
    RETURNING id, user_id, kind, gift_name, reason`
}

/** Old notices are never pushed late: they are only marked. */
export async function skipStaleNotifications(runner: QueryRunner): Promise<void> {
  await runner`UPDATE notifications SET pushed_at = now() WHERE pushed_at IS NULL AND created_at < now() - interval '1 day'`
}

export async function recordDelivery(runner: QueryRunner, subscriptionId: string, isDelivered: boolean): Promise<void> {
  if (isDelivered) await runner`UPDATE push_subscriptions SET last_success_at = now(), failures = 0 WHERE id = ${subscriptionId}`
  else await runner`UPDATE push_subscriptions SET failures = failures + 1 WHERE id = ${subscriptionId}`
}

/** Gone (404/410) or failing for weeks: the browser no longer listens. */
export async function deleteDeadSubscription(runner: QueryRunner, subscriptionId: string): Promise<void> {
  await runner`DELETE FROM push_subscriptions WHERE id = ${subscriptionId}`
}
