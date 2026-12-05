import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Transform, type Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { buildBackupName } from '#shared/domain/backup-archive'
import { openZipArchive } from '#server/core/archive/zip-reader'
import { getDatabase } from '#server/core/database/connection'
import { ConflictError, PayloadTooLargeError, BadRequestError } from '#server/core/errors/app-errors'
import { readBackupLimits, resolveWorkRoot } from './backup-config'
import { isJobRunning } from './backup-job'
import { listBackupRecords, saveBackupRecord } from './backup-repository'
import { describeBackupLocation, ensureBackupsBucket, measureBackupArchive, saveBackupArchive } from './backup-store'
import { readArchiveManifest } from './restore-validate'

/**
 * A backup brought from the admin's computer (16.7.0): received straight to disk (never in memory, at most the
 * configured size), opened and its manifest read, then saved in the backups' bucket like any other, under the name
 * its own manifest gives (made, version, database). It is listed even when it belongs to another version (it can
 * then only be downloaded); a restore checks everything again, byte by byte.
 */
const MAX_NAME_COPIES = 99

async function receiveToFile(body: Readable, path: string, maxBytes: number): Promise<string> {
  const hash = createHash('sha256')
  let received = 0
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      received += chunk.length
      if (received > maxBytes) return callback(new PayloadTooLargeError('errors.dataTooLarge'))
      hash.update(chunk)
      callback(null, chunk)
    },
  })
  await pipeline(body, counter, createWriteStream(path, { mode: 0o600 }))
  return hash.digest('hex')
}

async function pickFreeName(database: string, version: string, createdAt: Date): Promise<string> {
  for (let copy = 0; copy <= MAX_NAME_COPIES; copy++) {
    const name = buildBackupName(database, version, createdAt, copy)
    if ((await measureBackupArchive(name)) === null) return name
  }
  throw new ConflictError('errors.backupDuplicate')
}

export async function receiveUploadedBackup(body: Readable, declaredBytes: number): Promise<string> {
  if (isJobRunning()) throw new ConflictError('errors.backupRunning')
  const { uploadMaxBytes } = readBackupLimits()
  if (declaredBytes > uploadMaxBytes) throw new PayloadTooLargeError('errors.dataTooLarge')
  const directory = join(resolveWorkRoot(), `upload-${randomUUID()}`)
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'upload.zip')
  try {
    const sha256 = await receiveToFile(body, path, uploadMaxBytes)
    const archive = await openZipArchive(path).catch(() => {
      throw new BadRequestError('errors.backupUnreadable')
    })
    const manifest = await readArchiveManifest(archive).catch(() => null).finally(() => archive.close())
    const createdAt = manifest ? new Date(manifest.createdAt) : null
    if (!manifest || !createdAt || Number.isNaN(createdAt.getTime()) || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(manifest.appVersion)) throw new BadRequestError('errors.backupUnreadable')
    if ((await listBackupRecords(getDatabase())).some(record => record.sha256 === sha256)) throw new ConflictError('errors.backupDuplicate')
    const stamp = new Date(Math.floor(createdAt.getTime() / 1000) * 1000)
    const name = await pickFreeName(manifest.database.name, manifest.appVersion, stamp)
    await ensureBackupsBucket()
    await saveBackupArchive(name, path, manifest)
    const bytes = await measureBackupArchive(name)
    await saveBackupRecord(getDatabase(), {
      objectName: name, kind: 'uploaded', appVersion: manifest.appVersion, databaseName: manifest.database.name.slice(0, 63) || 'lista',
      createdAt: stamp, bytes: bytes ?? 0, sha256, location: describeBackupLocation(name), manifest,
    })
    return name
  }
  finally {
    await rm(directory, { recursive: true, force: true }).catch(() => {})
  }
}
