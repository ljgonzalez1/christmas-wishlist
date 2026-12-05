import type { MailTemplate } from '#shared/constants/mail'
import type { LocaleCode } from '#shared/i18n/locale-codes'

export type MailIcon = 'gift' | 'mail' | 'lock' | 'key' | 'check' | 'bell' | 'split' | 'cross' | 'star' | 'snow' | 'coin'
export type MailButtonTone = 'primary' | 'success' | 'danger' | 'neutral'

export interface MailButton {
  label: string
  url: string
  tone?: MailButtonTone
}

/** The blocks an e-mail is made of (already translated). Rendered both as HTML and as plain text. */
export interface MailContent {
  preheader: string
  icon: MailIcon
  title: string
  greeting?: string
  paragraphs: string[]
  code?: { label: string, value: string }
  details?: string[]
  /** Short text right before the buttons */
  buttonsLead?: string
  buttons?: MailButton[]
  fallbackUrl?: string
  notes?: string[]
  /** Adds the "keep this secret from the gift's owner" note */
  secret?: boolean
  /** Problems of a system alert: big plain-language title first, then the technical detail */
  problems?: MailProblemBlock[]
}

/** One problem in the admin's alert digest (already translated). */
export interface MailProblemBlock {
  title: string
  explanation: string
  action: string
  occurrences: string
  technical: string
}

/** Who receives a message. Accounts created by the admin may have no e-mail: their messages are skipped. */
export interface MailRecipient {
  email: string | null
  name: string | null
  locale: LocaleCode
  /** Owner of the web copy (deleted with the account) */
  accountId: string | null
}

export interface MailMessage {
  recipient: MailRecipient
  template: MailTemplate
  subject: string
  html: string
  text: string
}
