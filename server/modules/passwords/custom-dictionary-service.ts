import { TUNING } from '#shared/config/tuning'
import type { CustomDictionaryStatus } from '#shared/contracts/password'
import { PASSWORD_DICTIONARY_MAX_BYTES } from '#shared/constants/limits'
import { createSortedDictionary, normalizeWordList, type SortedDictionary } from '#shared/password/sorted-dictionary'
import { getDatabase } from '#server/core/database/connection'
import { PayloadTooLargeError, UnprocessableContentError, UnsupportedMediaTypeError } from '#server/core/errors/app-errors'
import type { UploadedFile } from '#server/core/http/multipart-form'
import { computeSha256 } from '#server/core/security/tokens'
import {
  deleteCustomDictionary, findCustomDictionary, findCustomDictionarySummary, saveCustomDictionary, type CustomDictionaryRecord,
} from './custom-dictionary-repository'

const CACHE_LIFETIME_MS = TUNING.serverModulesPasswordsCustomDictionaryService.CACHE_LIFETIME_MS
const TEXT_CONTENT_TYPES = new Set(['text/plain', 'application/octet-stream', ''])

let cached: { checkedAt: number, sha256: string | null, dictionary: SortedDictionary | null } | null = null

async function readCurrentRecord(): Promise<CustomDictionaryRecord | null> {
  return await findCustomDictionary(getDatabase())
}

/** The uploaded list ready for lookups (null when none was uploaded). Reloaded only when its content changes. */
export async function loadCustomDictionary(): Promise<SortedDictionary | null> {
  if (cached && Date.now() - cached.checkedAt < CACHE_LIFETIME_MS) return cached.dictionary
  const summary = await findCustomDictionarySummary(getDatabase())
  if (summary?.sha256 === cached?.sha256 && cached) {
    cached.checkedAt = Date.now()
    return cached.dictionary
  }
  const record = summary ? await readCurrentRecord() : null
  cached = { checkedAt: Date.now(), sha256: record?.sha256 ?? null, dictionary: record ? createSortedDictionary(record.content) : null }
  return cached.dictionary
}

/** The raw list, for browsers that check it while the person types. */
export async function findCustomDictionaryContent(): Promise<CustomDictionaryRecord | null> {
  return await readCurrentRecord()
}

export async function getCustomDictionaryStatus(): Promise<CustomDictionaryStatus> {
  const summary = await findCustomDictionarySummary(getDatabase())
  return {
    available: summary !== null,
    words: summary?.wordCount ?? 0,
    bytes: summary?.bytes ?? 0,
    fileName: summary?.fileName ?? null,
    uploadedAt: summary?.uploadedAt.toISOString() ?? null,
  }
}

function assertPlainTextFile(file: UploadedFile): void {
  if (!file.filename.toLowerCase().endsWith('.txt') || !TEXT_CONTENT_TYPES.has(file.contentType)) {
    throw new UnsupportedMediaTypeError('errors.dictionaryType')
  }
  if (file.data.length > PASSWORD_DICTIONARY_MAX_BYTES) throw new PayloadTooLargeError()
}

function decodeUtf8(data: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data)
  }
  catch {
    throw new UnprocessableContentError('errors.dictionaryEncoding')
  }
}

function countLines(text: string): number {
  return text ? text.split('\n').length - 1 : 0
}

/** Replaces the banned-password list with a .txt file (one password per line). */
export async function replaceCustomDictionary(file: UploadedFile, uploadedBy: string): Promise<void> {
  assertPlainTextFile(file)
  const content = normalizeWordList(decodeUtf8(file.data))
  const wordCount = countLines(content)
  if (wordCount === 0) throw new UnprocessableContentError('errors.dictionaryEmpty')
  await saveCustomDictionary(getDatabase(), { fileName: file.filename || null, content, wordCount, sha256: computeSha256(content) }, uploadedBy)
  cached = null
}

export async function removeCustomDictionary(): Promise<void> {
  await deleteCustomDictionary(getDatabase())
  cached = null
}
