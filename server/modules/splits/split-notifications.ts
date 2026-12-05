import { isLocaleCode } from '#shared/i18n/locale-codes'
import { buildAddressRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildSplitCancelledMail } from '../mail/messages/gift-mails'
import { getLastKnownDefaultLocale } from '../settings/site-settings-service'
import type { CancelledParticipant } from './split-participant-repository'

/** E-mails everyone whose participation was cancelled (except the person who caused it). */
export function notifyCancelledParticipants(participants: CancelledParticipant[], exceptUserId: string | null = null): void {
  for (const participant of participants) {
    if (!participant.inviteeEmail || (exceptUserId && participant.inviteeUserId === exceptUserId)) continue
    const locale = isLocaleCode(participant.inviteeLocale) ? participant.inviteeLocale : getLastKnownDefaultLocale()
    const name = participant.inviteeName ?? participant.inviteeEmail.split('@')[0] ?? null
    queueMail(buildSplitCancelledMail(buildAddressRecipient(participant.inviteeEmail, name, locale, participant.inviteeUserId), participant.giftName))
  }
}
