import { constants as fsConstants } from 'node:fs'
import { access, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getAppConfig } from '#server/core/config/app-config'
import { writeFileAtomically } from '#server/core/files/atomic-write'

/**
 * Small JSON files the watches keep in the local state folder (FILES_DIR/.watch), so
 * e-mail budgets and the mail settings survive restarts and work while the database is down.
 */
const STATE_FOLDER = '.watch'

function resolveStatePath(name: string): string {
  return join(getAppConfig().FILES_DIR, STATE_FOLDER, `${name}.json`)
}

/** The stored value, or null when there is none yet (or it is unreadable, which only loses a cache). */
export async function readWatchState(name: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(resolveStatePath(name), 'utf8')) as unknown
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError) return null
    throw error
  }
}

export async function writeWatchState(name: string, value: unknown): Promise<void> {
  await writeFileAtomically(resolveStatePath(name), JSON.stringify(value))
}

/** Creates the local state folder and checks that this process may write to it. */
export async function prepareLocalState(): Promise<void> {
  const directory = join(getAppConfig().FILES_DIR, STATE_FOLDER)
  await mkdir(directory, { recursive: true })
  await access(directory, fsConstants.W_OK)
}
