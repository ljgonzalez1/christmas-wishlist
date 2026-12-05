import { buildSplitPath, PAGE_PATHS } from '#shared/constants/routes'
import { convertBasisPointsToPercent } from '#shared/domain/split-shares'
import type { CurrencyCode } from '#shared/i18n/currencies'
import { formatDateTimeLong } from '#shared/i18n/date-format'
import { formatMoney } from '#shared/i18n/money-format'
import { createTranslator } from '#shared/i18n/translate'
import { buildAppLink } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { buildGreeting, composeMail } from '../mail-composer'

/** E-mails about reservations and shared gifts. */
export interface SplitInvitationDetails {
  inviterName: string
  ownerName: string
  giftName: string
  price: number
  suggestedBasisPoints: number | null
  message: string | null
  token: string
  currency: CurrencyCode
  expiresAt: Date
  timeZone: string
}

function buildSplitParams(recipient: MailRecipient, details: SplitInvitationDetails) {
  const translate = createTranslator(recipient.locale)
  const shareAmount = details.suggestedBasisPoints === null ? null : Math.round(details.price * details.suggestedBasisPoints / 10_000)
  return {
    inviter: details.inviterName,
    owner: details.ownerName,
    gift: details.giftName || translate('gift.untitled'),
    price: formatMoney(details.price, details.currency, recipient.locale),
    percent: details.suggestedBasisPoints === null ? '' : String(convertBasisPointsToPercent(details.suggestedBasisPoints)),
    share: shareAmount === null ? '' : formatMoney(shareAmount, details.currency, recipient.locale),
    message: details.message ?? '',
  }
}

export function buildSplitInvitationMail(recipient: MailRecipient, details: SplitInvitationDetails): MailMessage {
  const translate = createTranslator(recipient.locale)
  const params = buildSplitParams(recipient, details)
  const amountLine = details.suggestedBasisPoints === null ? translate('mail.splitInvite.price', params) : translate('mail.splitInvite.share', params)
  return composeMail('split_invite', recipient, translate('mail.splitInvite.subject', params), {
    preheader: translate('mail.splitInvite.intro', params), icon: 'split', title: translate('mail.splitInvite.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.splitInvite.intro', params), amountLine, ...(details.message ? [translate('mail.splitInvite.message', params)] : [])],
    buttons: [
      { label: translate('mail.splitInvite.accept'), url: buildAppLink(buildSplitPath(details.token, 'accept')), tone: 'success' },
      { label: translate('mail.splitInvite.reject'), url: buildAppLink(buildSplitPath(details.token, 'reject')), tone: 'neutral' },
    ],
    notes: [translate('mail.splitInvite.note', { date: formatDateTimeLong(details.expiresAt, recipient.locale, details.timeZone) })],
    secret: true,
  })
}

export function buildSplitResponseMail(recipient: MailRecipient, inviteeName: string, giftName: string, isAccepted: boolean): MailMessage {
  const translate = createTranslator(recipient.locale)
  const params = { invitee: inviteeName, gift: giftName || translate('gift.untitled') }
  const intro = isAccepted ? translate('mail.splitResponse.introAccepted', params) : translate('mail.splitResponse.introRejected', params)
  return composeMail('split_response', recipient,
    isAccepted ? translate('mail.splitResponse.subjectAccepted', params) : translate('mail.splitResponse.subjectRejected', params), {
      preheader: intro, icon: isAccepted ? 'check' : 'cross',
      title: isAccepted ? translate('mail.splitResponse.titleAccepted') : translate('mail.splitResponse.titleRejected'),
      greeting: buildGreeting(translate, recipient), paragraphs: [intro],
      buttons: [{ label: translate('mail.splitResponse.button'), url: buildAppLink(PAGE_PATHS.reservations) }],
    })
}

export function buildSplitCancelledMail(recipient: MailRecipient, rawGiftName: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const giftName = rawGiftName || translate('gift.untitled')
  return composeMail('split_cancelled', recipient, translate('mail.splitCancelled.subject', { gift: giftName }), {
    preheader: translate('mail.splitCancelled.intro', { gift: giftName }), icon: 'snow', title: translate('mail.splitCancelled.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.splitCancelled.intro', { gift: giftName }), translate('mail.splitCancelled.outro')],
  })
}

export function buildReservationReleasedMail(recipient: MailRecipient, rawGiftName: string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const giftName = rawGiftName || translate('gift.untitled')
  return composeMail('reservation_released', recipient, translate('mail.reservationReleased.subject', { gift: giftName }), {
    preheader: translate('mail.reservationReleased.intro', { gift: giftName }), icon: 'snow', title: translate('mail.reservationReleased.title'),
    greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.reservationReleased.intro', { gift: giftName }), translate('mail.reservationReleased.outro')],
    buttons: [{ label: translate('mail.reservationReleased.button'), url: buildAppLink(PAGE_PATHS.reservations) }],
  })
}
