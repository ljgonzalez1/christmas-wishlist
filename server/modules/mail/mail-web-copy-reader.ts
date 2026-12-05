import { getDatabase } from '#server/core/database/connection'
import { computeSha256 } from '#server/core/security/tokens'
import { readStoredFile } from '../storage/file-store'
import { findArchivedObjectKey } from './mail-archive-repository'

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/

/** The stored HTML of an e-mail's browser copy (null when unknown or expired). */
export async function findMailWebCopy(token: string): Promise<Buffer | null> {
  if (!TOKEN_PATTERN.test(token)) return null
  const objectKey = await findArchivedObjectKey(getDatabase(), computeSha256(token))
  return objectKey ? await readStoredFile('app', objectKey) : null
}
