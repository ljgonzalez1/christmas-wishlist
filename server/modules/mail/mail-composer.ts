import type { MailTemplate } from '#shared/constants/mail'
import type { Translator } from '#shared/i18n/translate'
import type { MailContent, MailMessage, MailRecipient } from './mail-content'
import { renderMailHtml } from './mail-html'
import { renderMailText } from './mail-text'

export function composeMail(template: MailTemplate, recipient: MailRecipient, subject: string, content: MailContent): MailMessage {
  return {
    recipient,
    template,
    subject,
    html: renderMailHtml(recipient.locale, content),
    text: renderMailText(recipient.locale, content),
  }
}

/** "Hello, Ana:" or the anonymous greeting. */
export function buildGreeting(translate: Translator, recipient: MailRecipient): string {
  return recipient.name ? translate('mail.hello', { name: recipient.name }) : translate('mail.helloAnon')
}
