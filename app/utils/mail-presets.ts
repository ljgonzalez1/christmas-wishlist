import type { SmtpSecurity } from '#shared/contracts/admin'

/**
 * Suggested values per mail provider (the form stays editable): server, the ports it offers (the first one is the
 * default) and the security each port uses. SMTP2GO also offers its HTTP API.
 */
export const MAIL_PROVIDERS = ['smtp2go', 'postmark', 'ses', 'sendgrid', 'mailgun', 'brevo', 'gmail', 'custom'] as const
export type MailProvider = typeof MAIL_PROVIDERS[number]

export interface PortOption {
  port: number
  security: SmtpSecurity
}

export interface MailPreset {
  host: string
  ports: PortOption[]
  /** A fixed SMTP user (SendGrid uses the word "apikey") */
  user: string | null
}

const STARTTLS = (port: number): PortOption => ({ port, security: 'starttls' })
const DIRECT_TLS = (port: number): PortOption => ({ port, security: 'tls' })

export const MAIL_PRESETS: Record<MailProvider, MailPreset> = {
  smtp2go: { host: 'mail.smtp2go.com', ports: [STARTTLS(2525), STARTTLS(587), STARTTLS(8025), STARTTLS(80), DIRECT_TLS(465), DIRECT_TLS(8465), DIRECT_TLS(443)], user: null },
  postmark: { host: 'smtp.postmarkapp.com', ports: [STARTTLS(587), STARTTLS(2525), STARTTLS(25)], user: null },
  ses: { host: 'email-smtp.us-east-1.amazonaws.com', ports: [STARTTLS(587), STARTTLS(2587), DIRECT_TLS(465), DIRECT_TLS(2465)], user: null },
  sendgrid: { host: 'smtp.sendgrid.net', ports: [STARTTLS(587), STARTTLS(2525), DIRECT_TLS(465)], user: 'apikey' },
  mailgun: { host: 'smtp.mailgun.org', ports: [STARTTLS(587), STARTTLS(2525), DIRECT_TLS(465)], user: null },
  brevo: { host: 'smtp-relay.brevo.com', ports: [STARTTLS(587), STARTTLS(2525), DIRECT_TLS(465)], user: null },
  gmail: { host: 'smtp.gmail.com', ports: [STARTTLS(587), DIRECT_TLS(465)], user: null },
  custom: { host: '', ports: [STARTTLS(587), DIRECT_TLS(465), STARTTLS(2525), STARTTLS(25)], user: null },
}

/** The provider a saved host belongs to (custom when none matches). */
export function detectMailProvider(host: string): MailProvider {
  return MAIL_PROVIDERS.find(provider => provider !== 'custom' && MAIL_PRESETS[provider].host === host) ?? (host.endsWith('.amazonaws.com') ? 'ses' : 'custom')
}
