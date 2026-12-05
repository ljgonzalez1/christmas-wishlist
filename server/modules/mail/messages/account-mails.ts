import { VERIFICATION_TTL_MINUTES } from '#shared/constants/limits'
import { buildReviewPath, buildTokenPath, PAGE_PATHS } from '#shared/constants/routes'
import { formatDateTimeLong } from '#shared/i18n/date-format'
import { createTranslator, type Translator } from '#shared/i18n/translate'
import { formatAddressInline, type Address } from '#shared/domain/address'
import { getMonthName } from '#shared/i18n/calendar'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getLocaleProfile } from '#shared/i18n/locale-profiles'
import type { MessageKey } from '#shared/i18n/message-types'
import { describeDevice } from '#shared/text/user-agent'
import { buildAppLink } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { buildGreeting, composeMail } from '../mail-composer'

/** E-mails about the account's life cycle: sign-up, review, blocking, deletion. */
export function buildAccountCreatedMail(recipient: MailRecipient, username: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(PAGE_PATHS.signIn)
  return composeMail('account_created', recipient, translate('mail.accountCreated.subject'), {
    preheader: translate('mail.accountCreated.intro'), icon: 'star', title: translate('mail.accountCreated.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.accountCreated.intro'), translate('mail.accountCreated.userLine', { username })],
    buttons: [{ label: translate('mail.accountCreated.button'), url }], fallbackUrl: url,
  })
}

export function buildVerificationMail(recipient: MailRecipient, code: string, token: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const url = buildAppLink(buildTokenPath(PAGE_PATHS.createAccount, token))
  return composeMail('verify_email', recipient, translate('mail.verifyEmail.subject', { code }), {
    preheader: translate('mail.verifyEmail.subject', { code }), icon: 'mail', title: translate('mail.verifyEmail.title'),
    greeting: translate('mail.helloAnon'), paragraphs: [translate('mail.verifyEmail.intro')],
    code: { label: translate('mail.codeLabel'), value: code },
    buttonsLead: translate('mail.orButton'), buttons: [{ label: translate('mail.verifyEmail.button'), url }], fallbackUrl: url,
    notes: [translate('mail.expires', { minutes: VERIFICATION_TTL_MINUTES }), translate('mail.verifyEmail.outro')],
  })
}

export function buildAlreadyRegisteredMail(recipient: MailRecipient): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('already_registered', recipient, translate('mail.alreadyRegistered.subject'), {
    preheader: translate('mail.alreadyRegistered.intro'), icon: 'bell', title: translate('mail.alreadyRegistered.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.alreadyRegistered.intro'), translate('mail.alreadyRegistered.outro')],
    buttons: [{ label: translate('mail.alreadyRegistered.button'), url: buildAppLink(PAGE_PATHS.forgotPassword) }],
  })
}

export function buildRequestReceivedMail(recipient: MailRecipient, username: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('request_received', recipient, translate('mail.requestReceived.subject'), {
    preheader: translate('mail.requestReceived.intro', { username }), icon: 'star', title: translate('mail.requestReceived.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.requestReceived.intro', { username }), translate('mail.requestReceived.outro')],
  })
}

/** What the admin sees about a sign-up request: what the person typed, plus where the request came from. */
export interface SignUpApplicant {
  name: string
  givenNames: string | null
  familyNames: string | null
  username: string
  email: string
  emailVerified: boolean
  phone: string | null
  birthday: { day: number, month: number } | null
  address: Address | null
  locale: LocaleCode | null
  createdAt: Date
  ip: string | null
  userAgent: string | null
}

export interface ReviewTokens {
  approve: string
  reject: string
}

function describeDeviceLine(translate: Translator, userAgent: string | null): string | null {
  if (!userAgent) return null
  const device = describeDevice(userAgent)
  return translate('mail.adminNewRequest.deviceValue', { kind: translate(`mail.adminNewRequest.kinds.${device.kind === '?' ? 'unknown' : device.kind}`), browser: device.browser, system: device.system })
}

/** "Label: value" lines, only for what the person actually gave (and the request's origin). */
function buildApplicantDetails(translate: Translator, applicant: SignUpApplicant, locale: LocaleCode, timeZone: string): string[] {
  const formatLine = (key: MessageKey, value: string | null): string | null => (value ? `${translate(key)}: ${value}` : null)
  const verified = translate(applicant.emailVerified ? 'mail.adminNewRequest.verified' : 'mail.adminNewRequest.unverified')
  const lines = [
    formatLine('mail.adminNewRequest.fields.givenNames', applicant.givenNames),
    formatLine('mail.adminNewRequest.fields.familyNames', applicant.familyNames),
    formatLine('mail.adminNewRequest.fields.username', applicant.username),
    formatLine('mail.adminNewRequest.fields.email', `${applicant.email} (${verified})`),
    formatLine('mail.adminNewRequest.fields.phone', applicant.phone),
    formatLine('mail.adminNewRequest.fields.birthday', applicant.birthday ? `${applicant.birthday.day} ${getMonthName(applicant.birthday.month, locale)}` : null),
    formatLine('mail.adminNewRequest.fields.address', applicant.address ? formatAddressInline(applicant.address, translate(`address.countries.${applicant.address.country}`)) : null),
    formatLine('mail.adminNewRequest.fields.language', applicant.locale ? getLocaleProfile(applicant.locale).nativeName : null),
    formatLine('mail.adminNewRequest.fields.requested', formatDateTimeLong(applicant.createdAt, locale, timeZone)),
    formatLine('mail.adminNewRequest.fields.ip', applicant.ip),
    formatLine('mail.adminNewRequest.fields.device', describeDeviceLine(translate, applicant.userAgent)),
  ]
  return lines.filter((entry): entry is string => entry !== null)
}

export function buildNewRequestMail(recipient: MailRecipient, applicant: SignUpApplicant, tokens: ReviewTokens, timeZone: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const params = { name: applicant.name, username: applicant.username }
  return composeMail('admin_new_request', recipient, translate('mail.adminNewRequest.subject', params), {
    preheader: translate('mail.adminNewRequest.intro', params), icon: 'bell', title: translate('mail.adminNewRequest.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.adminNewRequest.intro', params)], details: buildApplicantDetails(translate, applicant, recipient.locale, timeZone),
    buttons: [
      { label: translate('mail.adminNewRequest.approve'), url: buildAppLink(buildReviewPath(tokens.approve)), tone: 'success' },
      { label: translate('mail.adminNewRequest.reject'), url: buildAppLink(buildReviewPath(tokens.reject)), tone: 'danger' },
      { label: translate('mail.adminNewRequest.open'), url: buildAppLink(`${PAGE_PATHS.adminUsers}?status=pending`), tone: 'neutral' },
    ],
    notes: [translate('mail.adminNewRequest.outro')],
  })
}

export function buildAccountApprovedMail(recipient: MailRecipient, username: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('account_approved', recipient, translate('mail.accountApproved.subject'), {
    preheader: translate('mail.accountApproved.intro', { username }), icon: 'check', title: translate('mail.accountApproved.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.accountApproved.intro', { username })],
    buttons: [{ label: translate('mail.accountApproved.button'), url: buildAppLink(PAGE_PATHS.signIn) }],
  })
}

export function buildAccountRejectedMail(recipient: MailRecipient, reason: string | null): MailMessage {
  const translate = createTranslator(recipient.locale)
  const reasonLine = reason ? [translate('mail.accountRejected.reason', { reason })] : []
  return composeMail('account_rejected', recipient, translate('mail.accountRejected.subject'), {
    preheader: translate('mail.accountRejected.intro'), icon: 'cross', title: translate('mail.accountRejected.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.accountRejected.intro'), ...reasonLine, translate('mail.accountRejected.outro')],
  })
}

export function buildAccountBlockedMail(recipient: MailRecipient, username: string, reason: string | null): MailMessage {
  const translate = createTranslator(recipient.locale)
  const reasonLine = reason ? [translate('mail.accountBlocked.reason', { reason })] : []
  return composeMail('account_blocked', recipient, translate('mail.accountBlocked.subject'), {
    preheader: translate('mail.accountBlocked.intro', { username }), icon: 'lock', title: translate('mail.accountBlocked.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.accountBlocked.intro', { username }), ...reasonLine, translate('mail.accountBlocked.outro')],
  })
}

export function buildAccountUnblockedMail(recipient: MailRecipient, username: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('account_unblocked', recipient, translate('mail.accountUnblocked.subject'), {
    preheader: translate('mail.accountUnblocked.intro', { username }), icon: 'check', title: translate('mail.accountUnblocked.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.accountUnblocked.intro', { username })],
    buttons: [{ label: translate('mail.accountUnblocked.button'), url: buildAppLink(PAGE_PATHS.signIn) }],
  })
}

export function buildAccountDeletedMail(recipient: MailRecipient, username: string, isDeletedByAdmin: boolean): MailMessage {
  const translate = createTranslator(recipient.locale)
  const intro = isDeletedByAdmin
    ? translate('mail.accountDeleted.introAdmin', { username })
    : translate('mail.accountDeleted.introSelf', { username })
  return composeMail('account_deleted', recipient, translate('mail.accountDeleted.subject'), {
    preheader: intro, icon: 'snow', title: translate('mail.accountDeleted.title'), greeting: buildGreeting(translate, recipient),
    paragraphs: [intro, translate('mail.accountDeleted.outro')],
  })
}
