import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { Transform, type Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { DatabaseConnection } from '#shared/contracts/infrastructure'
import { buildPgEnvironment, findPgTool } from './backup-config'

/**
 * pg_dump and psql as child processes (16.7.0). They reach the database with the PG* variables of their own
 * environment only; their error output is kept short (first lines) and never holds the password. Stopping a job
 * ends the child (TERM, then KILL): its connection closes and PostgreSQL rolls back whatever it had open.
 */
const STDERR_KEEP_BYTES = 4096
const KILL_GRACE_MS = 5000

export class PgToolError extends Error {}

function collectErrorOutput(child: ChildProcess): () => string {
  let text = ''
  child.stderr?.on('data', (chunk: Buffer) => {
    if (text.length < STDERR_KEEP_BYTES) text += chunk.toString('utf8').slice(0, STDERR_KEEP_BYTES - text.length)
  })
  return () => text.split('\n').map(line => line.trim()).filter(line => line && !/^(?:NOTICE|DETAIL|HINT|CONTEXT):/.test(line)).slice(0, 3).join(' · ').slice(0, 400)
}

function stopChild(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }, KILL_GRACE_MS).unref()
}

function waitForExit(child: ChildProcess, name: string, readErrors: () => string): Promise<void> {
  return new Promise((resolve, reject) => {
    child.once('error', error => reject(new PgToolError(`${name} could not start: ${error.message}`)))
    child.once('close', (code, signal) => {
      if (code === 0) resolve()
      else reject(new PgToolError(`${name} failed (${signal ?? `exit ${code}`})${readErrors() ? `: ${readErrors()}` : ''}`))
    })
  })
}

/** Copies the database (the frozen transaction's snapshot) to a plain SQL file. @returns its size and SHA-256 */
export async function dumpDatabase(options: { connection: DatabaseConnection, snapshot: string, path: string, signal: AbortSignal, onBytes: (bytes: number) => void }): Promise<{ bytes: number, sha256: string }> {
  const tool = await findPgTool('pg_dump')
  const child = spawn(tool, [
    '--format=plain', '--no-owner', '--no-privileges', '--encoding=UTF8', '--schema=public', `--snapshot=${options.snapshot}`, '--no-sync',
  ], { env: buildPgEnvironment(options.connection, 'lista-backup-dump'), stdio: ['ignore', 'pipe', 'pipe'] })
  const readErrors = collectErrorOutput(child)
  const exited = waitForExit(child, 'pg_dump', readErrors)
  const stop = (): void => stopChild(child)
  options.signal.addEventListener('abort', stop, { once: true })
  const hash = createHash('sha256')
  let bytes = 0
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      hash.update(chunk)
      bytes += chunk.length
      options.onBytes(chunk.length)
      callback(null, chunk)
    },
  })
  try {
    await Promise.all([pipeline(child.stdout!, counter, createWriteStream(options.path, { mode: 0o600 })), exited])
  }
  catch (error) {
    stop()
    throw error
  }
  finally {
    options.signal.removeEventListener('abort', stop)
  }
  return { bytes, sha256: hash.digest('hex') }
}

/** Runs a script (a stream) with psql, stopping at the first error (ON_ERROR_STOP). */
export async function runPsqlScript(options: { connection: DatabaseConnection, script: Readable, signal: AbortSignal, applicationName: string }): Promise<void> {
  const tool = await findPgTool('psql')
  const child = spawn(tool, ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
    env: buildPgEnvironment(options.connection, options.applicationName), stdio: ['pipe', 'ignore', 'pipe'],
  })
  const readErrors = collectErrorOutput(child)
  const exited = waitForExit(child, 'psql', readErrors)
  const stop = (): void => stopChild(child)
  options.signal.addEventListener('abort', stop, { once: true })
  // psql may stop reading early (an error): what it reports matters more than the broken pipe
  const feeding = pipeline(options.script, child.stdin!).catch((error: unknown) => error)
  try {
    await exited
    const feedError = await feeding
    if (feedError) throw feedError
  }
  catch (error) {
    stop()
    options.script.destroy()
    throw error
  }
  finally {
    options.signal.removeEventListener('abort', stop)
  }
}

/** Major version of pg_dump or psql ("pg_dump (PostgreSQL) 17.6" → 17), or 0 when it cannot be told. */
export async function readPgToolMajor(name: 'pg_dump' | 'psql'): Promise<number> {
  const tool = await findPgTool(name)
  const child = spawn(tool, ['--version'], { env: { PATH: process.env.PATH ?? '/usr/bin:/bin' }, stdio: ['ignore', 'pipe', 'ignore'] })
  let output = ''
  child.stdout?.on('data', (chunk: Buffer) => {
    output += chunk.toString('utf8')
  })
  await waitForExit(child, name, () => '')
  return Number(/\(PostgreSQL\)\s+(\d+)/.exec(output)?.[1] ?? 0)
}
