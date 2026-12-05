import { CHANGE_CONFIRMATION_TTL_MINUTES, PASSWORD_RESET_TTL_MINUTES } from '#shared/constants/limits'
import { buildTokenPath, PAGE_PATHS } from '#shared/constants/routes'
import { createTranslator } from '#shared/i18n/translate'
import { buildAppLink } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { buildGreeting, composeMail } from '../mail-composer'

/** E-mails about passwords and e-mail addresses. */
export function buildPasswordResetMail(recipient: MailRecipient, username: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.resetPassword, token))
  return composeMail('password_reset', recipient, translate('mail.passwordReset.subject'), {
    preheader: translate('mail.passwordReset.intro', { username }), icon: 'key', title: translate('mail.passwordReset.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.passwordReset.intro', { username })],
    buttons: [{ label: translate('mail.passwordReset.button'), url }], fallbackUrl: url,
    notes: [translate('mail.passwordReset.note', { minutes: PASSWORD_RESET_TTL_MINUTES }), translate('mail.passwordReset.outro')],
  })
}

export function buildAdminPasswordResetMail(recipient: MailRecipient, username: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.resetPassword, token))
  return composeMail('password_reset_admin', recipient, translate('mail.passwordResetByAdmin.subject'), {
    preheader: translate('mail.passwordResetByAdmin.intro', { username }), icon: 'key', title: translate('mail.passwordResetByAdmin.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.passwordResetByAdmin.intro', { username })],
    buttons: [{ label: translate('mail.passwordResetByAdmin.button'), url }], fallbackUrl: url,
    notes: [translate('mail.passwordResetByAdmin.note', { minutes: PASSWORD_RESET_TTL_MINUTES })],
  })
}

export function buildPasswordChangeConfirmationMail(recipient: MailRecipient, username: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.confirmPasswordChange, token))
  return composeMail('password_change_confirm', recipient, translate('mail.passwordChangeConfirm.subject'), {
    preheader: translate('mail.passwordChangeConfirm.intro', { username }), icon: 'key', title: translate('mail.passwordChangeConfirm.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.passwordChangeConfirm.intro', { username })],
    buttons: [{ label: translate('mail.passwordChangeConfirm.button'), url }], fallbackUrl: url,
    notes: [translate('mail.passwordChangeConfirm.note', { minutes: CHANGE_CONFIRMATION_TTL_MINUTES }), translate('mail.passwordChangeConfirm.outro')],
  })
}

export function buildPasswordChangedMail(recipient: MailRecipient, username: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('password_changed', recipient, translate('mail.passwordChanged.subject'), {
    preheader: translate('mail.passwordChanged.intro', { username }), icon: 'lock', title: translate('mail.passwordChanged.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.passwordChanged.intro', { username }), translate('mail.passwordChanged.outro')],
    buttons: [{ label: translate('mail.passwordChanged.button'), url: buildAppLink(PAGE_PATHS.forgotPassword), tone: 'neutral' }],
  })
}

export function buildEmailChangeToNewAddressMail(recipient: MailRecipient, username: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.confirmEmailChange, token))
  return composeMail('email_change_new', recipient, translate('mail.emailChangeNew.subject'), {
    preheader: translate('mail.emailChangeNew.intro', { username }), icon: 'mail', title: translate('mail.emailChangeNew.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.emailChangeNew.intro', { username })],
    buttons: [{ label: translate('mail.emailChangeNew.button'), url }], fallbackUrl: url,
    notes: [translate('mail.emailChangeNew.note', { minutes: CHANGE_CONFIRMATION_TTL_MINUTES }), translate('mail.emailChangeNew.outro')],
  })
}

export function buildEmailChangeToOldAddressMail(recipient: MailRecipient, username: string, newEmail: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.confirmEmailChange, token))
  return composeMail('email_change_old', recipient, translate('mail.emailChangeOld.subject'), {
    preheader: translate('mail.emailChangeOld.intro', { username, newEmail }), icon: 'lock', title: translate('mail.emailChangeOld.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.emailChangeOld.intro', { username, newEmail })],
    buttons: [{ label: translate('mail.emailChangeOld.button'), url }], fallbackUrl: url,
    notes: [translate('mail.emailChangeOld.note', { minutes: CHANGE_CONFIRMATION_TTL_MINUTES }), translate('mail.emailChangeOld.outro')],
  })
}

export type EmailSide = 'old' | 'new'

export function buildEmailChangedMail(recipient: MailRecipient, username: string, newEmail: string, side: EmailSide): MailMessage {
  const translate = createTranslator(recipient.locale)
  const outro = side === 'old' ? translate('mail.emailChanged.outroOld') : translate('mail.emailChanged.outroNew')
  return composeMail('email_changed', recipient, translate('mail.emailChanged.subject'), {
    preheader: translate('mail.emailChanged.intro', { username, newEmail }), icon: 'check', title: translate('mail.emailChanged.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.emailChanged.intro', { username, newEmail }), outro],
  })
}

export function buildEmailChangedByAdminMail(recipient: MailRecipient, username: string, newEmail: string | null): MailMessage {
  const translate = createTranslator(recipient.locale)
  const intro = newEmail
    ? translate('mail.emailChangedByAdmin.intro', { username, newEmail })
    : translate('mail.emailChangedByAdmin.introRemoved', { username })
  return composeMail('email_changed_admin', recipient, translate('mail.emailChangedByAdmin.subject'), {
    preheader: intro, icon: 'mail', title: translate('mail.emailChangedByAdmin.title'), greeting: buildGreeting(translate, recipient),
    paragraphs: [intro, translate('mail.emailChangedByAdmin.signedOut')],
  })
}
