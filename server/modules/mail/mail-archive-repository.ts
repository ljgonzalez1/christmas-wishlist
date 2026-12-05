import type { MailTemplate } from '#shared/constants/mail'
import type { QueryRunner } from '#server/core/database/connection'

export interface MailArchiveRecord {
  id: string
  tokenHash: string
  objectKey: string
  template: MailTemplate
  accountId: string | null
  locale: string
  bytes: number
  expiresAt: Date
}

export async function insertMailArchive(runner: QueryRunner, record: MailArchiveRecord): Promise<void> {
  await runner`
    INSERT INTO mail_archive (id, token_hash, s3_key, template, user_id, locale, bytes, expires_at)
    VALUES (${record.id}, ${record.tokenHash}, ${record.objectKey}, ${record.template}, ${record.accountId}, ${record.locale},
            ${record.bytes}, ${record.expiresAt})`
}

/** The object key of a web copy that has not expired. */
export async function findArchivedObjectKey(runner: QueryRunner, tokenHash: string): Promise<string | null> {
  const [row] = await runner<{ s3Key: string }[]>`SELECT s3_key FROM mail_archive WHERE token_hash = ${tokenHash} AND expires_at > now()`
  return row?.s3Key ?? null
}

export async function listExpiredArchiveKeys(runner: QueryRunner, limit: number): Promise<string[]> {
  const rows = await runner<{ s3Key: string }[]>`SELECT s3_key FROM mail_archive WHERE expires_at <= now() ORDER BY expires_at LIMIT ${limit}`
  return rows.map(row => row.s3Key)
}

export async function deleteArchivesByKey(runner: QueryRunner, objectKeys: string[]): Promise<void> {
  await runner`DELETE FROM mail_archive WHERE s3_key = ANY(${objectKeys})`
}

/** The web copies among these keys that a row still points to (the storage sweep keeps them). */
export async function listKnownArchiveKeys(runner: QueryRunner, objectKeys: readonly string[]): Promise<Set<string>> {
  if (!objectKeys.length) return new Set()
  const rows = await runner<{ s3Key: string }[]>`SELECT s3_key FROM mail_archive WHERE s3_key = ANY(${objectKeys as string[]}::text[])`
  return new Set(rows.map(row => row.s3Key))
}
