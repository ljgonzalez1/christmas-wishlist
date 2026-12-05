import webpush from 'web-push'
import type { NotificationKind } from '#shared/contracts/notification'
import { describeNotificationText, findNotificationPushPath } from '#shared/domain/notification-texts'
import { isLocaleCode, type LocaleCode } from '#shared/i18n/locale-codes'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { createTranslator } from '#shared/i18n/translate'
import { findCanonicalOrigin, getSiteText } from '#server/core/config/site-links'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { getSiteSettings } from '../settings/site-settings-service'
import { deleteDeadSubscription, listSubscriptionsOf, recordDelivery, type ClaimedNotification, type PushSubscriptionRecord } from './push-repository'
import { getVapidKeys } from './vapid-keys'

/** What the service worker shows (sw-template.txt, "push" event). */
export interface PushMessage {
  title: string
  body: string
  url: string
  tag: string
}

const TIME_TO_LIVE_SECONDS = 24 * 60 * 60
const GONE_STATUSES = new Set([404, 410])

/** RFC 8292 asks for a contact: the site's https address, else the first administrator's e-mail. */
async function findVapidSubject(): Promise<string> {
  const origin = findCanonicalOrigin()
  if (origin.startsWith('https://')) return origin
  const [admin] = await getDatabase()<{ email: string }[]>`SELECT email FROM users WHERE role = 'admin' AND email IS NOT NULL ORDER BY created_at LIMIT 1`
  return `mailto:${admin?.email ?? 'admin@example.com'}`
}

/** Sends one message to one browser; a browser that is gone is forgotten. */
export async function deliverPush(subscription: PushSubscriptionRecord, message: PushMessage): Promise<boolean> {
  const keys = await getVapidKeys()
  try {
    await webpush.sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(message),
      { TTL: TIME_TO_LIVE_SECONDS, urgency: 'normal', vapidDetails: { subject: await findVapidSubject(), publicKey: keys.publicKey, privateKey: keys.privateKey } },
    )
    await recordDelivery(getDatabase(), subscription.id, true)
    return true
  }
  catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode ?? 0
    if (GONE_STATUSES.has(statusCode)) await deleteDeadSubscription(getDatabase(), subscription.id)
    else {
      await recordDelivery(getDatabase(), subscription.id, false)
      logger.warn('web push not delivered', { statusCode, error: describeError(error) })
    }
    return false
  }
}

function buildMessage(notice: ClaimedNotification, locale: LocaleCode): PushMessage {
  const kind = notice.kind as NotificationKind
  return {
    title: getSiteText(getLanguage(locale)).name,
    body: describeNotificationText({ kind, giftName: notice.giftName, reason: notice.reason }, createTranslator(locale)),
    url: findNotificationPushPath(kind),
    tag: `ln-${kind}`,
  }
}

/** Every claimed notice to every browser of its person, in that person's language. */
export async function pushNotices(notices: readonly ClaimedNotification[]): Promise<void> {
  const defaultLocale = (await getSiteSettings()).defaultLocale
  const subscriptions = await listSubscriptionsOf(getDatabase(), [...new Set(notices.map(notice => notice.userId))])
  for (const notice of notices) {
    for (const subscription of subscriptions.filter(entry => entry.userId === notice.userId)) {
      await deliverPush(subscription, buildMessage(notice, isLocaleCode(subscription.locale) ? subscription.locale : defaultLocale))
    }
  }
}
