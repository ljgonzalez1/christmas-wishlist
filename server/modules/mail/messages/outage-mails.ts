import { PAGE_PATHS } from '#shared/constants/routes'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import { ALERTS } from '#shared/config/alerts'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { createTranslator, type Translator } from '#shared/i18n/translate'
import { buildAppLink, getSiteText } from '#server/core/config/site-links'
import type { MailMessage, MailRecipient } from '../mail-content'
import { composeMail } from '../mail-composer'

/** Who noticed: the app itself (its database) or the sentinel container (database, API, pages). */
export type OutageWatcher = 'app' | 'sentinel'

export interface OutageNotice {
  kind: ProblemKind
  watcher: OutageWatcher
  failures: number
  failingSince: Date
  failureTimes: Date[]
  technical: string
}

const WATCHER_TEXT_KEYS = { app: 'mail.outage.watcherApp', sentinel: 'mail.outage.watcherSentinel' } as const

function buildSubject(translate: Translator, tagKey: 'mail.outage.subjectTag' | 'mail.outage.resolvedTag', recipient: MailRecipient, title: string): string {
  const siteName = getSiteText(getLanguage(recipient.locale)).name
  const subject = `[${translate(tagKey, { site: siteName })}] ${title}`
  return subject.length > ALERTS.subjectMaxLength ? `${subject.slice(0, ALERTS.subjectMaxLength - 1)}…` : subject
}

/** "The database is not answering": plain words first, then which checks failed and why. */
export function buildOutageMail(recipient: MailRecipient, notice: OutageNotice, formatInstant: (instant: Date) => string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const title = translate(`alerts.kinds.${notice.kind}.title`)
  const failures = translate('mail.outage.failures', { count: notice.failures, since: formatInstant(notice.failingSince) })
  const times = notice.failureTimes.map(formatInstant).join(', ')
  return composeMail('system_alert', recipient, buildSubject(translate, 'mail.outage.subjectTag', recipient, title), {
    preheader: title, icon: 'bell', title: translate('mail.outage.title'),
    paragraphs: [translate('mail.outage.seenBy', { watcher: translate(WATCHER_TEXT_KEYS[notice.watcher]) }), translate('mail.outage.intro')],
    problems: [{
      title, explanation: translate(`alerts.kinds.${notice.kind}.explanation`), action: translate(`alerts.kinds.${notice.kind}.action`),
      occurrences: `${failures} ${times}`, technical: notice.technical.slice(0, ALERTS.technicalCharacters),
    }],
    buttons: [{ label: translate('mail.outage.button'), url: buildAppLink(PAGE_PATHS.home), tone: 'neutral' }],
  })
}

/** "It is answering again", sent only after an outage e-mail. */
export function buildRecoveryMail(recipient: MailRecipient, kind: ProblemKind, failingSince: Date, recoveredAt: Date, formatInstant: (instant: Date) => string): MailMessage {
  const translate = createTranslator(recipient.locale)
  const problem = translate(`alerts.kinds.${kind}.title`)
  const resolved = translate('mail.outage.resolved', { problem, since: formatInstant(failingSince), until: formatInstant(recoveredAt) })
  return composeMail('system_alert', recipient, buildSubject(translate, 'mail.outage.resolvedTag', recipient, problem), {
    preheader: resolved, icon: 'check', title: translate('mail.outage.resolvedTitle'), paragraphs: [resolved],
    buttons: [{ label: translate('mail.outage.button'), url: buildAppLink(PAGE_PATHS.home), tone: 'success' }],
  })
}
