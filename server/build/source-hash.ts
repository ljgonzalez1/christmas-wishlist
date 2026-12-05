import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/**
 * CODE hash of this build: SHA-256 over the app's source (app/, server/, shared/, nuxt.config.ts, package.json,
 * yarn.lock), file by file and in a fixed order, so the same code always gives the same hash on any machine.
 * Together with the database schema hash and the database seed it forms the deployment ID
 * (server/core/deployment). Also used as Nuxt's buildId.
 */
export function computeSourceHash(root: string): string {
  const files: string[] = []
  const collectFiles = (directory: string) => {
    for (const name of readdirSync(directory).sort()) {
      if (name === 'node_modules' || name.startsWith('.')) continue
      const path = join(directory, name)
      if (statSync(path).isDirectory()) collectFiles(path)
      else files.push(path)
    }
  }
  for (const directory of ['app', 'server', 'shared']) collectFiles(join(root, directory))
  for (const file of ['nuxt.config.ts', 'package.json', 'yarn.lock']) files.push(join(root, file))
  const hash = createHash('sha256')
  for (const file of files) {
    let body: Buffer
    try {
      body = readFileSync(file)
    }
    catch {
      continue
    }
    hash.update(relative(root, file).split(sep).join('/')).update('\0').update(createHash('sha256').update(body).digest('hex')).update('\n')
  }
  return hash.digest('hex')
}
