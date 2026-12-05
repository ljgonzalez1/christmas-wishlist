import type { QueryRunner } from '#server/core/database/connection'

/** The list of banned passwords uploaded by the admin (sorted, lowercased, one per line). */
export interface CustomDictionaryRecord {
  fileName: string | null
  content: string
  wordCount: number
  sha256: string
  uploadedAt: Date
}

export interface CustomDictionarySummary {
  fileName: string | null
  wordCount: number
  bytes: number
  sha256: string
  uploadedAt: Date
}

const CUSTOM_LIST_NAME = 'custom'

export async function findCustomDictionary(runner: QueryRunner): Promise<CustomDictionaryRecord | null> {
  const [row] = await runner<CustomDictionaryRecord[]>`
    SELECT file_name, content, word_count, sha256, uploaded_at FROM password_blocklists WHERE name = ${CUSTOM_LIST_NAME}`
  return row ?? null
}

export async function findCustomDictionarySummary(runner: QueryRunner): Promise<CustomDictionarySummary | null> {
  const [row] = await runner<CustomDictionarySummary[]>`
    SELECT file_name, word_count, octet_length(content) AS bytes, sha256, uploaded_at
      FROM password_blocklists WHERE name = ${CUSTOM_LIST_NAME}`
  return row ?? null
}

export async function saveCustomDictionary(runner: QueryRunner, record: Omit<CustomDictionaryRecord, 'uploadedAt'>, uploadedBy: string): Promise<void> {
  await runner`
    INSERT INTO password_blocklists (id, name, file_name, content, word_count, sha256, uploaded_by)
    VALUES (${crypto.randomUUID()}, ${CUSTOM_LIST_NAME}, ${record.fileName}, ${record.content}, ${record.wordCount}, ${record.sha256}, ${uploadedBy})
    ON CONFLICT (name) DO UPDATE SET file_name = EXCLUDED.file_name, content = EXCLUDED.content, word_count = EXCLUDED.word_count,
      sha256 = EXCLUDED.sha256, uploaded_by = EXCLUDED.uploaded_by, uploaded_at = now()`
}

export async function deleteCustomDictionary(runner: QueryRunner): Promise<void> {
  await runner`DELETE FROM password_blocklists WHERE name = ${CUSTOM_LIST_NAME}`
}
