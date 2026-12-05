import { TUNING } from '#shared/config/tuning'
import { sanitizeEmail, isValidEmail } from '#shared/text/email'
import { reportSystemProblem } from '#server/core/alerts/error-reporting'
import { getDatabase } from '#server/core/database/connection'
import { UpstreamError } from '#server/core/errors/app-errors'
import { describeError, logger } from '#server/core/logging/logger'
import type { MailMessage } from './mail-content'
import { cleanHeaderValue } from './mail-escaping'
import { insertMailLog, type MailStatus } from './mail-log-repository'
import { getMailSettings, isTemplateEnabled, resolveWebViewBase } from './mail-settings-service'
import type { MailSettings } from './mail-settings'
import { deliverMessage, PermanentDeliveryError } from './mail-transport'
import { prepareWebCopy } from './mail-web-copy'

export interface SendOptions {
  /** Send even when the admin switched this template off (the test e-mail) */
  ignoreDisabledTemplate?: boolean
  /** Someone is waiting for the answer: one attempt, no retries (they see the result and may try again) */
  isInteractive?: boolean
  /** Put the delivery error in the exception (only for the admin) */
  revealError?: boolean
}

/** What happened to one message (also written to the mail log). */
export interface DeliveryOutcome {
  status: MailStatus
  error: string | null
  messageId?: string | null
  /** The "open in the browser" link went with it */
  hasWebCopy?: boolean
}

const RETRY_DELAYS_MS = [1_500, 3_000]
const ERROR_MAX_LENGTH = TUNING.serverModulesMailMailSender.ERROR_MAX_LENGTH

function waitFor(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function recordOutcome(message: MailMessage, outcome: DeliveryOutcome, archiveId: string | null, bodyText: string | null): Promise<void> {
  try {
    await insertMailLog(getDatabase(), {
      recipient: message.recipient.email ? sanitizeEmail(message.recipient.email) : null,
      template: message.template,
      subject: cleanHeaderValue(message.subject),
      status: outcome.status,
      error: outcome.error,
      bodyText,
      archiveId,
      messageId: outcome.messageId ?? null,
    })
  }
  catch (error) {
    logger.warn('mail log could not be written', { error: describeError(error) })
  }
}

function describeDeliveryError(error: unknown): string {
  return describeError(error).replace(/\s+/g, ' ').slice(0, ERROR_MAX_LENGTH)
}

/** Tries a few times (once when someone waits for it); a permanent rejection stops at once. */
async function deliverWithRetries(settings: MailSettings, message: MailMessage, address: string, isInteractive = false): Promise<DeliveryOutcome> {
  let lastError = ''
  const retries = isInteractive ? 0 : RETRY_DELAYS_MS.length
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return { status: 'sent', error: null, messageId: await deliverMessage(settings, message, address) }
    }
    catch (error) {
      lastError = describeDeliveryError(error)
      if (error instanceof PermanentDeliveryError || attempt === retries) break
      await waitFor(RETRY_DELAYS_MS[attempt]!)
    }
  }
  return { status: 'failed', error: lastError }
}

async function selectSkipReason(message: MailMessage, settings: MailSettings, options: SendOptions): Promise<string | null> {
  if (!message.recipient.email) return 'no e-mail address'
  if (!options.ignoreDisabledTemplate && !(await isTemplateEnabled(message.template))) return 'notification disabled'
  return settings.transport === 'disabled' ? 'mail disabled' : null
}

async function sendAndRecord(message: MailMessage, options: SendOptions): Promise<DeliveryOutcome> {
  const settings = await getMailSettings()
  const skipReason = await selectSkipReason(message, settings, options)
  if (skipReason) {
    const outcome: DeliveryOutcome = { status: 'skipped', error: skipReason }
    await recordOutcome(message, outcome, null, null)
    return outcome
  }
  const address = sanitizeEmail(message.recipient.email)
  if (!isValidEmail(address)) return { status: 'failed', error: 'invalid recipient' }
  const prepared = await prepareWebCopy(message, resolveWebViewBase(settings))
  if (settings.transport === 'log') {
    await recordOutcome(message, { status: 'logged', error: null }, prepared.archiveId, prepared.message.text)
    logger.info('mail recorded (log transport)', { template: message.template })
    return { status: 'logged', error: null, hasWebCopy: prepared.archiveId !== null }
  }
  const outcome = await deliverWithRetries(settings, prepared.message, address, options.isInteractive === true)
  await recordOutcome(message, outcome, prepared.archiveId, null)
  return { ...outcome, hasWebCopy: prepared.archiveId !== null }
}

function reportFailure(message: MailMessage, outcome: DeliveryOutcome): void {
  if (outcome.status !== 'failed' || message.template === 'system_alert') return
  reportSystemProblem(new Error(`Mail delivery failed (${message.template}): ${outcome.error ?? ''}`), { component: 'mail' })
}

/** Sends a message and tells how it went (never throws): for callers that must know, like the alert digest. */
export async function sendMailWithOutcome(message: MailMessage, options: SendOptions = {}): Promise<DeliveryOutcome> {
  try {
    return await sendAndRecord(message, options)
  }
  catch (error) {
    return { status: 'failed', error: describeError(error) }
  }
}

/** Sends a message; failures are logged, recorded and reported to the admin, never thrown. */
export async function sendMail(message: MailMessage, options: SendOptions = {}): Promise<void> {
  try {
    reportFailure(message, await sendAndRecord(message, options))
  }
  catch (error) {
    logger.error('mail could not be sent', { template: message.template, error: describeError(error) })
  }
}

/** Sends a message the person is waiting for. @throws UpstreamError when it could not be sent after retrying. */
export async function sendMailOrFail(message: MailMessage, options: SendOptions = {}): Promise<DeliveryOutcome> {
  const outcome = await sendAndRecord(message, { isInteractive: true, ...options })
  reportFailure(message, outcome)
  if (outcome.status !== 'failed') return outcome
  throw options.revealError ? new UpstreamError('api.mailTestFailed', { error: outcome.error ?? '' }) : new UpstreamError('errors.mailFailed')
}

/** Sends without delaying the HTTP response. */
export function queueMail(message: MailMessage): void {
  void sendMail(message)
}
