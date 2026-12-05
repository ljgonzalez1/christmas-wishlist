import { formatDateTimeShort } from '#shared/i18n/date-format'
import type { MailMessage, MailRecipient } from '../mail/mail-content'
import { buildMailSettings } from '../mail/mail-settings'
import { deliverMessage } from '../mail/mail-transport'
import { buildOutageMail, buildRecoveryMail, type OutageNotice } from '../mail/messages/outage-mails'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import { readContactSnapshot, type ContactSnapshot } from './contact-snapshot'

/**
 * Sends outage e-mails WITHOUT the database: settings and address come from the last snapshot, and nothing is
 * written to the mail log (it lives in the database that may be down).
 */
const DELIVERING_TRANSPORTS = new Set(['smtp', 'smtp2go-api'])

interface DeliveryRoute {
  snapshot: ContactSnapshot
  recipient: MailRecipient
}

async function findDeliveryRoute(): Promise<DeliveryRoute | null> {
  const snapshot = await readContactSnapshot()
  if (!snapshot?.admin) return null
  if (!DELIVERING_TRANSPORTS.has(buildMailSettings(snapshot.storedMailSettings).transport)) return null
  const recipient: MailRecipient = { email: snapshot.admin.email, name: snapshot.admin.name, locale: snapshot.admin.locale, accountId: null }
  return { snapshot, recipient }
}

/** Whether an outage e-mail could leave now (SMTP or the API configured, and an admin address known). */
export async function canDeliverOutageMail(): Promise<boolean> {
  return (await findDeliveryRoute()) !== null
}

function buildInstantFormatter(route: DeliveryRoute): (instant: Date) => string {
  return instant => formatDateTimeShort(instant, route.recipient.locale, route.snapshot.timeZone)
}

async function deliverToAdmin(compose: (route: DeliveryRoute) => MailMessage): Promise<void> {
  const route = await findDeliveryRoute()
  if (!route) throw new Error('No mail route for outage notices (mail settings or admin e-mail missing)')
  const settings = buildMailSettings(route.snapshot.storedMailSettings)
  await deliverMessage(settings, compose(route), route.recipient.email ?? '')
}

export async function sendOutageMail(notice: OutageNotice): Promise<void> {
  await deliverToAdmin(route => buildOutageMail(route.recipient, notice, buildInstantFormatter(route)))
}

export async function sendRecoveryMail(kind: ProblemKind, failingSince: Date, recoveredAt: Date): Promise<void> {
  await deliverToAdmin(route => buildRecoveryMail(route.recipient, kind, failingSince, recoveredAt, buildInstantFormatter(route)))
}
