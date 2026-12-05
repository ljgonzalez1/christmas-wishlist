import { PAGE_PATHS } from '#shared/constants/routes'
import type { CurrencyCode } from '#shared/i18n/currencies'
import { ALERTS } from '#shared/config/alerts'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { createTranslator, type Translator } from '#shared/i18n/translate'
import { buildAppLink, getSiteText } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { buildGreeting, composeMail } from '../mail-composer'

/** E-mails about the site itself. */
export interface CurrencyChange {
  from: CurrencyCode
  to: CurrencyCode
  rateText: string
}

export function buildCurrencyChangedMail(recipient: MailRecipient, change: CurrencyChange): MailMessage {
  const translate = createTranslator(recipient.locale)
  const params = { from: change.from, to: change.to, rate: change.rateText, currency: change.to }
  return composeMail('currency_changed', recipient, translate('mail.currencyChanged.subject', params), {
    preheader: translate('mail.currencyChanged.intro', params), icon: 'coin', title: translate('mail.currencyChanged.title'),
    greeting: buildGreeting(translate, recipient), paragraphs: [translate('mail.currencyChanged.intro', params)],
  })
}

export function buildTestMail(recipient: MailRecipient): MailMessage {
  const translate = createTranslator(recipient.locale)
  return composeMail('test', recipient, translate('mail.test.subject'), {
    preheader: translate('mail.test.intro'), icon: 'gift', title: translate('mail.test.title'), greeting: buildGreeting(translate, recipient),
    paragraphs: [translate('mail.test.intro')], buttons: [{ label: translate('mail.visit'), url: buildAppLink(PAGE_PATHS.home) }],
  })
}

/** One problem of the digest, as stored in the queue. */
export interface ProblemDigestEntry {
  kind: ProblemKind
  summary: string
  detail: string
  miniLog: string
  occurrences: number
  firstOccurrences: Date[]
}

function truncateText(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

function describeOccurrences(translate: Translator, entry: ProblemDigestEntry, formatInstant: (instant: Date) => string): string {
  const times = entry.firstOccurrences.map(formatInstant).join(', ')
  return translate('mail.systemAlert.occurrences', { count: entry.occurrences, times })
}

function buildTechnicalText(entry: ProblemDigestEntry): string {
  const miniLog = entry.miniLog ? `\n\n${entry.miniLog}` : ''
  return truncateText(`${entry.summary}\n\n${entry.detail}${miniLog}`, ALERTS.technicalCharacters)
}

/** "[Site error] Database not answering · Disk almost full" — short, because long subjects get rejected. */
function buildSubject(translate: Translator, siteName: string, titles: string[]): string {
  const tag = `[${translate('mail.systemAlert.subjectTag', { site: siteName })}]`
  return truncateText(`${tag} ${[...new Set(titles)].join(' · ')}`, ALERTS.subjectMaxLength)
}

/** The admin's digest: each problem in big plain words, how often and when it started, then the technical detail. */
export function buildSystemAlertMail(recipient: MailRecipient, entries: ProblemDigestEntry[], formatInstant: (instant: Date) => string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const siteName = getSiteText(getLanguage(recipient.locale)).name
  const problems = entries.map(entry => ({
    title: translate(`alerts.kinds.${entry.kind}.title`),
    explanation: translate(`alerts.kinds.${entry.kind}.explanation`),
    action: translate(`alerts.kinds.${entry.kind}.action`),
    occurrences: describeOccurrences(translate, entry, formatInstant),
    technical: buildTechnicalText(entry),
  }))
  return composeMail('system_alert', recipient, buildSubject(translate, siteName, problems.map(problem => problem.title)), {
    preheader: translate('mail.systemAlert.intro', { count: entries.length }), icon: 'bell', title: translate('mail.systemAlert.title'),
    paragraphs: [translate('mail.systemAlert.intro', { count: entries.length })],
    problems,
    buttons: [{ label: translate('mail.systemAlert.button'), url: buildAppLink(PAGE_PATHS.adminSystem), tone: 'danger' }],
  })
}
