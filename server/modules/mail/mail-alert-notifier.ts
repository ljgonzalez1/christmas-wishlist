import { formatDateTimeShort } from '#shared/i18n/date-format'
import type { AlertNotifier } from '#server/core/alerts/alert-notifier'
import type { QueuedProblem } from '#server/core/alerts/alert-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { findAdminRecipient } from './mail-recipients'
import { sendMailWithOutcome } from './mail-sender'
import { getMailSettings } from './mail-settings-service'
import { buildSystemAlertMail } from './messages/system-mails'

const DELIVERING_TRANSPORTS = new Set(['smtp', 'smtp2go-api'])
const DELIVERED_STATUSES = new Set(['sent'])

/** Tells the admin by e-mail about problems the app could not solve (registered at start-up). */
export const mailAlertNotifier: AlertNotifier = {
  async isReady(): Promise<boolean> {
    const [settings, recipient] = await Promise.all([getMailSettings(), findAdminRecipient()])
    return DELIVERING_TRANSPORTS.has(settings.transport) && !!recipient?.email
  },

  async sendDigest(problems: QueuedProblem[]): Promise<void> {
    const recipient = await findAdminRecipient()
    if (!recipient?.email) throw new Error('The admin has no e-mail address')
    const { timeZone } = await getSiteSettings()
    const formatInstant = (instant: Date): string => formatDateTimeShort(instant, recipient.locale, timeZone)
    const outcome = await sendMailWithOutcome(buildSystemAlertMail(recipient, problems, formatInstant), { ignoreDisabledTemplate: true })
    if (!DELIVERED_STATUSES.has(outcome.status)) throw new Error(`Alert e-mail not delivered: ${outcome.error ?? outcome.status}`)
  },
}
