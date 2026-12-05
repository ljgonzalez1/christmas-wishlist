import { randomUUID } from 'node:crypto'
import { TUNING } from '#shared/config/tuning'
import nodemailer, { type Transporter } from 'nodemailer'
import { isValidEmail } from '#shared/text/email'
import { buildDefaultSenderAddress } from '#server/core/config/site-links'
import type { MailMessage } from './mail-content'
import { cleanHeaderValue } from './mail-escaping'
import { attachSiteImages } from './mail-inline-images'
import type { MailSettings } from './mail-settings'

/** A delivery failure that retrying will not fix (rejected recipient, bad credentials…). */
export class PermanentDeliveryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PermanentDeliveryError'
  }
}

const SEND_TIMEOUT_MS = TUNING.serverModulesMailMailTransport.SEND_TIMEOUT_MS
const SMTP2GO_API_URL = 'https://api.smtp2go.com/v3/email/send'
/** RFC 3834: sent by a program, so no out-of-office reply comes back (nothing Microsoft-only, nothing else) */
const AUTOMATIC_HEADERS = { 'Auto-Submitted': 'auto-generated' }

let openTransport: { key: string, transporter: Transporter } | null = null

export function closeMailTransport(): void {
  openTransport?.transporter.close()
  openTransport = null
}

function getSmtpTransport(settings: MailSettings): Transporter {
  const key = JSON.stringify([settings.host, settings.port, settings.security, settings.user, settings.password])
  if (openTransport?.key === key) return openTransport.transporter
  closeMailTransport()
  const transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.security === 'tls',
    requireTLS: settings.security === 'starttls',
    ignoreTLS: settings.security === 'none',
    auth: settings.user ? { user: settings.user, pass: settings.password ?? '' } : undefined,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: settings.security !== 'none', servername: settings.host },
    pool: false,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  openTransport = { key, transporter }
  return transporter
}

export function getSenderAddress(settings: MailSettings): string {
  return settings.fromAddress && isValidEmail(settings.fromAddress) ? settings.fromAddress : buildDefaultSenderAddress()
}

/** The part after "@" of the sender (the Message-ID and the pictures' Content-IDs live there). */
function readSenderDomain(settings: MailSettings): string {
  return getSenderAddress(settings).split('@').pop()?.toLowerCase() || 'localhost'
}

function formatAddress(name: string | null, address: string): string {
  return name ? `${cleanHeaderValue(name)} <${address}>` : address
}

async function deliverWithSmtp(settings: MailSettings, message: MailMessage, recipientAddress: string): Promise<string> {
  const domain = readSenderDomain(settings)
  const embedded = await attachSiteImages(message.html, domain)
  const messageId = `<${randomUUID()}@${domain}>`
  try {
    await getSmtpTransport(settings).sendMail({
      messageId,
      from: { name: cleanHeaderValue(settings.fromName), address: getSenderAddress(settings) },
      to: message.recipient.name ? { name: cleanHeaderValue(message.recipient.name), address: recipientAddress } : recipientAddress,
      subject: cleanHeaderValue(message.subject),
      text: message.text,
      html: embedded.html,
      attachments: embedded.images.map(image => ({ filename: image.filename, content: image.content, contentType: image.contentType, cid: image.contentId, contentDisposition: 'inline' as const })),
      headers: AUTOMATIC_HEADERS,
      disableFileAccess: true,
      disableUrlAccess: true,
    })
    return messageId
  }
  catch (error) {
    const responseCode = (error as { responseCode?: number }).responseCode ?? 0
    if (responseCode >= 500) throw new PermanentDeliveryError(error instanceof Error ? error.message : String(error))
    throw error
  }
}

async function deliverWithApi(settings: MailSettings, message: MailMessage, recipientAddress: string): Promise<string | null> {
  const embedded = await attachSiteImages(message.html, null)
  const response = await fetch(SMTP2GO_API_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'accept': 'application/json', 'X-Smtp2go-Api-Key': settings.apiKey ?? '' },
    body: JSON.stringify({
      sender: formatAddress(settings.fromName, getSenderAddress(settings)),
      to: [formatAddress(message.recipient.name, recipientAddress)],
      subject: cleanHeaderValue(message.subject),
      html_body: embedded.html,
      text_body: message.text,
      inlines: embedded.images.map(image => ({ filename: image.filename, fileblob: image.content.toString('base64'), mimetype: image.contentType })),
      custom_headers: [{ header: 'Auto-Submitted', value: 'auto-generated' }],
      fastaccept: true,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  })
  const body = await response.json().catch(() => ({})) as { data?: { failed?: number, error?: string, email_id?: string } }
  if (response.ok && (body.data?.failed ?? 0) === 0) return body.data?.email_id ? `smtp2go:${String(body.data.email_id).slice(0, 120)}` : null
  const description = `HTTP ${response.status} ${(body.data?.error ?? '').slice(0, 200)}`
  const isPermanent = response.status >= 400 && response.status < 500 && response.status !== 429
  throw isPermanent ? new PermanentDeliveryError(description) : new Error(description)
}

/**
 * Hands the message to the configured service and returns its Message-ID (SMTP) or the service's id (API).
 * @throws on failure (PermanentDeliveryError when retrying is useless).
 */
export async function deliverMessage(settings: MailSettings, message: MailMessage, recipientAddress: string): Promise<string | null> {
  if (settings.transport === 'smtp') return await deliverWithSmtp(settings, message, recipientAddress)
  return await deliverWithApi(settings, message, recipientAddress)
}

/** The SMTP connection problem, or null when it works (or another transport is in use). */
export async function findSmtpConnectionProblem(settings: MailSettings): Promise<string | null> {
  if (settings.transport !== 'smtp') return null
  try {
    await getSmtpTransport(settings).verify()
    return null
  }
  catch (error) {
    return (error instanceof Error ? error.message : String(error)).slice(0, 200)
  }
}
