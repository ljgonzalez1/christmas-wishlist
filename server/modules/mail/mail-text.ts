import type { LocaleCode } from '#shared/i18n/locale-codes'
import { createTranslator } from '#shared/i18n/translate'
import { buildAppLink } from '#server/core/config/site-links'
import type { MailContent } from './mail-content'
import { cleanPlainText } from './mail-escaping'
import { WEBVIEW_TEXT_END, WEBVIEW_TEXT_START, WEBVIEW_URL_PLACEHOLDER } from './mail-webview'

function listButtonLines(content: MailContent): string[] {
  if (!content.buttons?.length) return []
  const lead = content.buttonsLead ? [cleanPlainText(content.buttonsLead)] : []
  return ['', ...lead, ...content.buttons.map(button => `${cleanPlainText(button.label)}: ${button.url}`)]
}

/** The plain-text alternative of an e-mail. */
export function renderMailText(locale: LocaleCode, content: MailContent): string {
  const translate = createTranslator(locale)
  const formatSection = (lines: string[] | undefined): string[] => (lines?.length ? ['', ...lines.map(cleanPlainText)] : [])
  return [
    `${WEBVIEW_TEXT_START}${cleanPlainText(translate('mail.webView'))}: ${WEBVIEW_URL_PLACEHOLDER}${WEBVIEW_TEXT_END}`,
    content.title.toUpperCase(), '',
    ...(content.greeting ? [cleanPlainText(content.greeting), ''] : []),
    ...content.paragraphs.map(cleanPlainText),
    ...(content.code ? ['', `${cleanPlainText(content.code.label)}: ${content.code.value}`] : []),
    ...formatSection(content.details),
    ...listButtonLines(content),
    ...formatSection(content.notes),
    ...(content.secret ? ['', cleanPlainText(translate('mail.secret'))] : []),
    ...(content.problems ?? []).flatMap(problem => [
      '', `■ ${cleanPlainText(problem.title).toUpperCase()}`, cleanPlainText(problem.explanation), cleanPlainText(problem.action),
      cleanPlainText(problem.occurrences), '---', problem.technical, '---',
    ]),
    '', cleanPlainText(translate('mail.signature')), buildAppLink('/'), '',
    `${cleanPlainText(translate('mail.automatic'))} ${cleanPlainText(translate('mail.ignore'))}`,
  ].join('\n')
}
