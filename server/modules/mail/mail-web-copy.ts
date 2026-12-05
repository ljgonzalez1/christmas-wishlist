import type { MailTemplate } from '#shared/constants/mail'
import { getAppConfig } from '#server/core/config/app-config'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { computeSha256, createRandomToken } from '#server/core/security/tokens'
import { buildMailCopyKey } from '../storage/file-keys'
import { writeStoredFile } from '../storage/file-store'
import type { MailMessage } from './mail-content'
import { insertMailArchive } from './mail-archive-repository'
import { fillHtmlWebView, fillTextWebView, removeHtmlWebView, removeTextWebView } from './mail-webview'

/** Templates with short-lived links: their web copy expires after one day. */
const SENSITIVE_TEMPLATES = new Set<MailTemplate>([
  'verify_email', 'password_reset', 'password_reset_admin', 'password_change_confirm', 'email_change_new', 'email_change_old', 'system_alert',
])

/** The message ready to send plus the id of its stored web copy (null when there is none). */
export interface PreparedMail {
  message: MailMessage
  archiveId: string | null
}

function computeExpiry(template: MailTemplate): Date {
  const days = SENSITIVE_TEMPLATES.has(template) ? 1 : getAppConfig().MAIL_WEBVIEW_DAYS
  return new Date(Date.now() + days * 86_400_000)
}

function stripWebView(message: MailMessage): MailMessage {
  return { ...message, html: removeHtmlWebView(message.html), text: removeTextWebView(message.text) }
}

async function storeWebCopy(message: MailMessage, baseUrl: string): Promise<PreparedMail> {
  const token = createRandomToken()
  const tokenHash = computeSha256(token)
  const expiresAt = computeExpiry(message.template)
  const objectKey = buildMailCopyKey(expiresAt, tokenHash)
  const copy = Buffer.from(removeHtmlWebView(message.html).replace('<head>', '<head><meta name="robots" content="noindex,nofollow">'), 'utf8')
  await writeStoredFile('app', objectKey, copy)
  const archiveId = crypto.randomUUID()
  await insertMailArchive(getDatabase(), {
    id: archiveId, tokenHash, objectKey, template: message.template, accountId: message.recipient.accountId,
    locale: message.recipient.locale, bytes: copy.length, expiresAt,
  })
  const url = `${baseUrl.replace(/\/+$/, '')}/mail/${token}`
  return { message: { ...message, html: fillHtmlWebView(message.html, url), text: fillTextWebView(message.text, url) }, archiveId }
}

/**
 * Adds the "open this e-mail in your browser" link when a web-view address is configured (storing the copy);
 * otherwise, during the setup (no photo store yet: its test e-mail goes without it) or when storing fails, the
 * message goes out without that line.
 */
export async function prepareWebCopy(message: MailMessage, baseUrl: string): Promise<PreparedMail> {
  if (!baseUrl || !isSetupComplete()) return { message: stripWebView(message), archiveId: null }
  try {
    return await storeWebCopy(message, baseUrl)
  }
  catch (error) {
    logger.warn('mail web copy could not be stored', { template: message.template, error: describeError(error) })
    return { message: stripWebView(message), archiveId: null }
  }
}
