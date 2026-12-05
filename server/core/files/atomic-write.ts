import { randomBytes } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Writes a temporary file next to the target and renames it: readers see the old or the new file, never half. */
export async function writeFileAtomically(target: string, data: Buffer | string, mode = 0o600): Promise<void> {
  const temporary = `${target}.${randomBytes(6).toString('hex')}.tmp`
  await mkdir(dirname(target), { recursive: true })
  try {
    await writeFile(temporary, data, { flag: 'wx', mode })
    await rename(temporary, target)
  }
  catch (error) {
    await rm(temporary, { force: true })
    throw error
  }
}
