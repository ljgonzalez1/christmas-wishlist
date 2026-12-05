import type { MailTemplate } from '#shared/constants/mail'
import type { QueryRunner } from '#server/core/database/connection'

import type { MailDeliveryStatus } from '#shared/contracts/admin'

export type MailStatus = MailDeliveryStatus

export interface MailLogRecord {
  recipient: string | null
  template: MailTemplate
  subject: string
  status: MailStatus
  error: string | null
  /** Only with the "log" transport (development and tests) */
  bodyText: string | null
  archiveId: string | null
  messageId: string | null
}

export interface StoredMailLog extends Omit<MailLogRecord, 'bodyText' | 'archiveId'> {
  id: string
  createdAt: Date
}

export async function insertMailLog(runner: QueryRunner, record: MailLogRecord): Promise<void> {
  await runner`
    INSERT INTO mail_log (to_email, template, subject, status, error, body_text, archive_id, message_id)
    VALUES (${record.recipient}, ${record.template}, ${record.subject}, ${record.status}, ${record.error}, ${record.bodyText}, ${record.archiveId}, ${record.messageId})`
}

export async function listRecentMailLog(runner: QueryRunner, limit: number): Promise<StoredMailLog[]> {
  return await runner<StoredMailLog[]>`
    SELECT id::text AS id, to_email AS recipient, template, subject, status, error, message_id, created_at
      FROM mail_log ORDER BY created_at DESC LIMIT ${limit}`
}
