import type { SmtpSecurity } from '#shared/contracts/admin'
import { MAIL_TEMPLATES, MAIL_TRANSPORTS, MANDATORY_MAIL_TEMPLATES, TEMPLATES_OFF_BY_DEFAULT, type MailTemplate, type MailTransport } from '#shared/constants/mail'
import { decryptSecret } from '#server/core/security/secret-box'

/** How e-mail leaves the server (chosen by the setup, editable in the panel). Secrets are stored encrypted. */
export interface MailSettings {
  transport: MailTransport
  host: string
  port: number
  security: SmtpSecurity
  user: string | null
  password: string | null
  apiKey: string | null
  fromName: string
  fromAddress: string | null
  /** Whether e-mails carry the "open this e-mail in your browser" link (on by default) */
  webViewEnabled: boolean
  /** Another address for that link ('' = the site's own address, which is the usual choice) */
  webViewBaseUrl: string
}

/** The settings as stored (secrets sealed with the settings key). */
export interface StoredMailSettings extends Omit<MailSettings, 'password' | 'apiKey'> {
  sealedPassword: string | null
  sealedApiKey: string | null
}

export type EnabledTemplates = Record<MailTemplate, boolean>

export const MAIL_SETTINGS_KEY = 'mail'
export const ENABLED_TEMPLATES_KEY = 'mail_enabled'

type LooseRecord = Partial<Record<string, unknown>>

function readLooseRecord(value: unknown): LooseRecord {
  return value && typeof value === 'object' ? value as LooseRecord : {}
}

/** Until the setup saves its own: SMTP2GO's usual server with STARTTLS, and nothing sent (no account yet). */
export const DEFAULT_MAIL_SETTINGS: MailSettings = {
  transport: 'disabled', host: 'mail.smtp2go.com', port: 2525, security: 'starttls', user: null, password: null, apiKey: null,
  fromName: 'Lista Navideña', fromAddress: null, webViewEnabled: true, webViewBaseUrl: '',
}

function readSmtpSecurity(value: unknown): SmtpSecurity {
  return value === 'tls' || value === 'none' || value === 'starttls' ? value : DEFAULT_MAIL_SETTINGS.security
}

function readSealedSecret(stored: LooseRecord, field: string): string | null {
  const sealed = stored[field]
  return typeof sealed === 'string' ? decryptSecret(sealed) : null
}

function readText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback
}

/** Stored values win; anything never saved falls back to DEFAULT_MAIL_SETTINGS. */
export function buildMailSettings(storedValue: unknown): MailSettings {
  const stored = readLooseRecord(storedValue)
  const transport = stored.transport
  return {
    transport: (MAIL_TRANSPORTS as readonly unknown[]).includes(transport) ? transport as MailTransport : DEFAULT_MAIL_SETTINGS.transport,
    host: readText(stored.host, DEFAULT_MAIL_SETTINGS.host),
    port: typeof stored.port === 'number' ? stored.port : DEFAULT_MAIL_SETTINGS.port,
    security: readSmtpSecurity(stored.security),
    user: typeof stored.user === 'string' ? stored.user : null,
    password: readSealedSecret(stored, 'sealedPassword'),
    apiKey: readSealedSecret(stored, 'sealedApiKey'),
    fromName: readText(stored.fromName, DEFAULT_MAIL_SETTINGS.fromName),
    fromAddress: readText(stored.fromAddress, '') || null,
    webViewEnabled: typeof stored.webViewEnabled === 'boolean' ? stored.webViewEnabled : DEFAULT_MAIL_SETTINGS.webViewEnabled,
    webViewBaseUrl: typeof stored.webViewBaseUrl === 'string' ? stored.webViewBaseUrl : '',
  }
}

export function isTemplateMandatory(template: MailTemplate): boolean {
  return MANDATORY_MAIL_TEMPLATES.includes(template)
}

/** Mandatory templates are always on; the rest follow the panel, else their default. */
export function buildEnabledTemplates(storedValue: unknown): EnabledTemplates {
  const stored = readLooseRecord(storedValue)
  const entries = MAIL_TEMPLATES.map((template) => {
    const choice = stored[template]
    const isEnabled = isTemplateMandatory(template) || (typeof choice === 'boolean' ? choice : !TEMPLATES_OFF_BY_DEFAULT.includes(template))
    return [template, isEnabled] as const
  })
  return Object.fromEntries(entries) as EnabledTemplates
}
