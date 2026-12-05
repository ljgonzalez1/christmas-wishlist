import { PAGE_PATHS } from '#shared/constants/routes'
import { createTranslator } from '#shared/i18n/translate'
import { buildAppLink } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { buildGreeting, composeMail } from '../mail-composer'

/** 16.9.0: e-mails written by the admin, the add-options reminder and a member's invitation. */
const PARAGRAPH_BREAK = /\n\s*\n/

/** The admin's own message: their subject and text (paragraphs at blank lines), as plain text in the house style. */
export function buildAdminMessageMail(recipient: MailRecipient, subject: string, body: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const paragraphs = body.split(PARAGRAPH_BREAK).map(paragraph => paragraph.trim()).filter(Boolean)
  return composeMail('admin_message', recipient, subject, {
    preheader: paragraphs[0]?.slice(0, 120) ?? subject, icon: 'mail', title: subject, greeting: buildGreeting(translate, recipient),
    paragraphs, notes: [translate('mail.adminMessage.note')],
  })
}

export interface OptionsReminderFacts {
  daysLeft: number
  /** The stage's minimum (null when the admin hides it from members) */
  minimum: number | null
  count: number
  listPath: string
}

/** Always a recommendation: nothing on a list is promised, but a few different ideas help whoever wants to give. */
export function buildOptionsReminderMail(recipient: MailRecipient, facts: OptionsReminderFacts): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(facts.listPath)
  const advice = facts.minimum === null
    ? translate('mail.optionsReminder.adviceSome')
    : translate('mail.optionsReminder.advice', { count: facts.minimum })
  return composeMail('options_reminder', recipient, translate('mail.optionsReminder.subject'), {
    preheader: advice, icon: 'gift', title: translate('mail.optionsReminder.title'), greeting: buildGreeting(translate, recipient),
    paragraphs: [
      translate('mail.optionsReminder.days', { count: facts.daysLeft }),
      translate('mail.optionsReminder.noPromise'),
      advice,
      translate('mail.optionsReminder.current', { count: facts.count }),
    ],
    buttons: [{ label: translate('mail.optionsReminder.button'), url }], fallbackUrl: url,
    notes: [translate('mail.optionsReminder.maximum')],
  })
}

/** A member invites someone (the admin allowed it): the link opens the sign-up with the address already proven. */
export function buildInvitationMail(recipient: MailRecipient, inviterName: string, token: string, days: number): MailMessage {
  const translate = createTranslator(recipient.locale)
  // The token travels after "#": browsers never send it to any server (nor to the logs of a proxy)
  const url = `${buildAppLink(PAGE_PATHS.createAccount)}#invite=${encodeURIComponent(token)}`
  return composeMail('invitation', recipient, translate('mail.invitation.subject', { name: inviterName }), {
    preheader: translate('mail.invitation.intro', { name: inviterName }), icon: 'star', title: translate('mail.invitation.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.invitation.intro', { name: inviterName }), translate('mail.invitation.what')],
    buttons: [{ label: translate('mail.invitation.button'), url }], fallbackUrl: url,
    notes: [translate('mail.invitation.expires', { count: days }), translate('mail.invitation.ignore')],
  })
}
