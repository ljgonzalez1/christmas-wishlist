import { WATCH } from '#shared/config/watch'
import { getDatabase } from '#server/core/database/connection'
import { readSetupCompletedAt } from '../bootstrap/setup-state'
import { readWatchState, writeWatchState } from '../watch/watch-state-file'

/**
 * The sentinel mails nothing until setup finished WATCH.sentinel.activationDelayMinutes ago. The instant is copied
 * to its own volume, so it still knows after a restart while the database is down.
 */
const ACTIVATION_FILE = 'setup'
const MINUTE_MS = 60_000

let knownSetupInstant: Date | null = null

function parseInstant(value: unknown): Date | null {
  const instant = typeof value === 'string' ? new Date(value) : null
  return instant && !Number.isNaN(instant.getTime()) ? instant : null
}

/** Reads the mark from the database (when it answers) and remembers it. */
export async function refreshSetupInstant(): Promise<void> {
  const fromDatabase = await readSetupCompletedAt(getDatabase())
  if (!fromDatabase || fromDatabase.getTime() === knownSetupInstant?.getTime()) return
  knownSetupInstant = fromDatabase
  await writeWatchState(ACTIVATION_FILE, fromDatabase.toISOString())
}

export async function isSentinelActive(): Promise<boolean> {
  knownSetupInstant ??= parseInstant(await readWatchState(ACTIVATION_FILE))
  if (!knownSetupInstant) return false
  return Date.now() - knownSetupInstant.getTime() >= WATCH.sentinel.activationDelayMinutes * MINUTE_MS
}
