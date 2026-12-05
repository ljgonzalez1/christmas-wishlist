import { TUNING } from '#shared/config/tuning'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { LogCopyView, LogFileView } from '#shared/contracts/admin'
import { getAppConfig } from '#server/core/config/app-config'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError } from '#server/core/errors/app-errors'
import { LOG_FILE_NAME, listLogFiles } from '#server/core/logging/log-file'
import { describeError, logger } from '#server/core/logging/logger'
import { buildAppFileUrl } from '../images/image-url'
import { buildLogCopyKey, isLogCopyKey } from '../storage/file-keys'
import { deleteStoredFile, readStoredFile, writeStoredFile } from '../storage/file-store'
import { findLiveLogCopy, forgetStoreFile, listLogCopies, recordStoreFile } from '../storage/store-file-repository'

/**
 * The log for the admin: a copy of the chosen file is put in the file store under a random uuid and served on the
 * photo address (`…/_logs/<uuid>.log`): no password dialog, no redirect, nothing to guess. It answers while its row
 * in store_files is alive (COPY_LIFETIME_HOURS), and a newer copy of the same file replaces the older one.
 */
const COPY_LIFETIME_MS = TUNING.serverModulesLogsLogPublicationService.COPY_LIFETIME_HOURS * 3_600_000
const MEBIBYTE = 1024 * 1024
/** The current file stays under LOG_FILE_MAX_MB (plus a last flush), an archive under LOG_CHUNK_MB compressed */
const EXTRA_MEBIBYTES = 4

export interface LogCopyFile {
  data: Buffer
  contentType: string
  downloadName: string
}

function readCopyLimit(): number {
  const config = getAppConfig()
  return (Math.max(config.LOG_FILE_MAX_MB, config.LOG_CHUNK_MB) + EXTRA_MEBIBYTES) * MEBIBYTE
}

function isArchiveName(name: string): boolean {
  return name.endsWith('.tar.gz')
}

/** The current file is named after the moment it was copied (it keeps changing); archives keep their own name. */
function chooseDownloadName(label: string, createdAt: Date): string {
  if (isArchiveName(label)) return label
  return `lista-${createdAt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}.log`
}

export async function listLogFileViews(): Promise<LogFileView[]> {
  return (await listLogFiles()).map(file => ({ name: file.name, bytes: file.size, modifiedAt: file.modifiedAt.toISOString(), isCurrent: file.name === LOG_FILE_NAME }))
}

/** Copies one file of the log (the current one or an archive) to the photo address; @returns where to open it. */
export async function publishLogFile(name: string): Promise<LogCopyView> {
  const file = (await listLogFiles()).find(entry => entry.name === name)
  if (!file) throw new NotFoundError()
  if (file.size > readCopyLimit()) throw new NotFoundError()
  const data = await readFile(file.path)
  const uuid = randomUUID()
  const extension = isArchiveName(name) ? 'tar.gz' : 'log'
  const key = buildLogCopyKey(uuid, extension)
  const expiresAt = new Date(Date.now() + COPY_LIFETIME_MS)
  const earlier = await listLogCopies(getDatabase(), name)
  await writeStoredFile('app', key, data)
  await recordStoreFile(getDatabase(), { bucket: 'app', key, purpose: 'log', label: name, bytes: data.length, expiresAt })
  for (const earlierKey of earlier) {
    await forgetStoreFile(getDatabase(), 'app', earlierKey)
    await deleteStoredFile('app', earlierKey).catch(error => logger.warn('old log copy not deleted (the clean-up retries)', { error: describeError(error) }))
  }
  logger.info('log copy published', { file: name, bytes: data.length })
  const url = buildAppFileUrl(`_logs/${uuid}.${extension}`)
  return { name, bytes: data.length, url, downloadUrl: `${url}?download=1`, expiresAt: expiresAt.toISOString() }
}

/** The copy behind `…/_logs/<file>`, or null when it does not exist (any more). */
export async function readLogCopy(fileName: string): Promise<LogCopyFile | null> {
  const key = `_logs/${fileName}`
  if (!isLogCopyKey(key)) return null
  const record = await findLiveLogCopy(getDatabase(), key)
  if (!record) return null
  const data = await readStoredFile('app', key, readCopyLimit())
  if (!data) return null
  return {
    data,
    contentType: key.endsWith('.tar.gz') ? 'application/gzip' : 'text/plain; charset=utf-8',
    downloadName: chooseDownloadName(record.label, record.createdAt),
  }
}
