import { readFile } from 'node:fs/promises'
import { STORAGE } from '#shared/config/storage'
import type { ZipArchive } from '#server/core/archive/zip-reader'
import { deleteStoredFile, writeStoredFile } from '../storage/file-store'
import { processItems, resolveItemPath, type StorageItem } from './backup-files'
import type { StorageEntry } from './restore-validate'

/**
 * The files side of a restore (16.7.0). The current files were copied first (the temporary backup); only what
 * differs is written (same name, size and CRC-32 means the same file), and every write is recorded so it can be
 * undone from that copy: a file that existed gets its old bytes back, a new one is deleted. Files the backup does
 * not have are deleted only once the database is restored and checked.
 */
export interface StoragePlan {
  writes: (StorageEntry & { existed: boolean })[]
  extras: StorageItem[]
  unchanged: number
}

export interface AppliedWrite {
  role: StorageEntry['role']
  key: string
  existed: boolean
}

function buildItemId(item: { role: string, key: string }): string {
  return `${item.role}/${item.key}`
}

export function planStorageChanges(current: StorageItem[], wanted: StorageEntry[]): StoragePlan {
  const currentById = new Map(current.map(item => [buildItemId(item), item]))
  const wantedIds = new Set(wanted.map(buildItemId))
  const writes: StoragePlan['writes'] = []
  let unchanged = 0
  for (const item of wanted) {
    const existing = currentById.get(buildItemId(item))
    if (existing && existing.bytes === item.entry.size && (existing.crc ?? -1) >>> 0 === item.entry.crc >>> 0) unchanged++
    else writes.push({ ...item, existed: !!existing })
  }
  return { writes, extras: current.filter(item => !wantedIds.has(buildItemId(item))), unchanged }
}

/**
 * The record of every file a restore is about to write (16.13.1: an explicit journal instead of an array filled
 * behind the caller's back). An entry is added BEFORE its file is written, so a failure half-way still lists it and
 * going back puts every touched file back.
 */
export interface StorageWriteJournal {
  readonly writes: AppliedWrite[]
}

export function createWriteJournal(): StorageWriteJournal {
  return { writes: [] }
}

export interface StorageWriteRun {
  archive: ZipArchive
  plan: StoragePlan
  journal: StorageWriteJournal
  onFileWritten: (bytes: number) => void
  shouldStop: () => boolean
}

/** Writes the files that differ, noting each one in the journal first. @throws when stopped half-way */
export async function applyStorageWrites(run: StorageWriteRun): Promise<void> {
  await processItems(run.plan.writes, async (write) => {
    const data = await run.archive.readEntry(write.entry, STORAGE.maxStoredFileBytes)
    run.journal.writes.push({ role: write.role, key: write.key, existed: write.existed })
    await writeStoredFile(write.role, write.key, data)
    run.onFileWritten(data.length)
  }, run.shouldStop)
  if (run.shouldStop()) throw new Error('Stopped while writing the files')
}

/** Puts back what the journal says was written, from the temporary copy. @returns how many could not be put back */
export async function undoStorageWrites(journal: StorageWriteJournal, previousRoot: string): Promise<number> {
  let failed = 0
  await processItems(journal.writes, async (write) => {
    try {
      if (write.existed) await writeStoredFile(write.role, write.key, await readFile(resolveItemPath(previousRoot, write.role, write.key)))
      else await deleteStoredFile(write.role, write.key)
    }
    catch {
      failed++
    }
  }, () => false)
  return failed
}

/** Deletes the files the backup does not have. @returns how many could not be deleted */
export async function deleteStorageExtras(extras: StorageItem[]): Promise<number> {
  let failed = 0
  await processItems(extras, async (item) => {
    await deleteStoredFile(item.role, item.key).catch(() => {
      failed++
    })
  }, () => false)
  return failed
}
