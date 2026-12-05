import { TUNING } from '#shared/config/tuning'
import type { MailLogEntry } from '#shared/contracts/admin'
import { sanitizeEmail } from '#shared/text/email'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import { listRecentMailLog, type StoredMailLog } from './mail-log-repository'

const MAIL_LOG_PAGE_SIZE = TUNING.serverModulesMailMailLogService.MAIL_LOG_PAGE_SIZE

function mapToMailLogEntry(record: StoredMailLog): MailLogEntry {
  return {
    id: record.id,
    template: record.template,
    recipient: record.recipient ? sanitizeEmail(record.recipient) : null,
    subject: sanitizeText(record.subject),
    status: record.status,
    error: record.error ? sanitizeText(record.error) : null,
    messageId: record.messageId ? sanitizeText(record.messageId) : null,
    createdAt: record.createdAt.toISOString(),
  }
}

export async function listRecentMail(): Promise<MailLogEntry[]> {
  return (await listRecentMailLog(getDatabase(), MAIL_LOG_PAGE_SIZE)).map(mapToMailLogEntry)
}
