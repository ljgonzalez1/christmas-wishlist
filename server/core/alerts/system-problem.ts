import { TUNING } from '#shared/config/tuning'
import { createHash } from 'node:crypto'
import type { ProblemKind } from '#shared/domain/problem-kinds'

/** Where a problem happened (request route or background component). */
export interface ProblemContext {
  method?: string
  path?: string
  component?: string
}

export type { ProblemKind }

/** A problem the app could not solve by itself: a short summary for people, then the technical detail. */
export interface SystemProblem {
  fingerprint: string
  kind: ProblemKind
  summary: string
  detail: string
}

const SUMMARY_MAX_LENGTH = TUNING.serverCoreAlertsSystemProblem.SUMMARY_MAX_LENGTH
const DETAIL_MAX_LENGTH = TUNING.serverCoreAlertsSystemProblem.DETAIL_MAX_LENGTH
const STACK_MAX_LENGTH = TUNING.serverCoreAlertsSystemProblem.STACK_MAX_LENGTH
const MESSAGE_MAX_LENGTH = TUNING.serverCoreAlertsSystemProblem.MESSAGE_MAX_LENGTH
const FINGERPRINT_LENGTH = TUNING.serverCoreAlertsSystemProblem.FINGERPRINT_LENGTH
const DATABASE_CONNECTION_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENOTFOUND', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECT_TIMEOUT'])
const FILE_PERMISSION_CODES = new Set(['EACCES', 'EPERM', 'EROFS'])
const POSTGRES_STATE_PATTERN = /^[0-9A-Z]{5}$/

function describeContext(context: ProblemContext): string {
  if (context.component) return context.component
  return context.method && context.path ? `${context.method} ${context.path.split('?')[0]}` : 'unknown'
}

function readStack(error: unknown): string {
  if (error instanceof Error) return (error.stack ?? `${error.name}: ${error.message}`).slice(0, STACK_MAX_LENGTH)
  return String(error).slice(0, STACK_MAX_LENGTH)
}

function readMessage(error: unknown): string {
  return (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, MESSAGE_MAX_LENGTH)
}

function readErrorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : ''
}

function isTimeout(error: unknown): boolean {
  const name = error instanceof Error ? error.name : ''
  return name === 'TimeoutError' || name === 'AbortError' || readErrorCode(error) === 'ETIMEDOUT'
}

/** Sorts a thrown value into a family the admin can understand. */
export function classifyProblem(error: unknown, context: ProblemContext): ProblemKind {
  const code = readErrorCode(error)
  if (code === 'ENOSPC') return 'disk_full'
  if (FILE_PERMISSION_CODES.has(code)) return 'file_store'
  if (DATABASE_CONNECTION_CODES.has(code) && context.component !== 'external') return 'database_unreachable'
  if (POSTGRES_STATE_PATTERN.test(code)) return code.startsWith('08') || code.startsWith('57') ? 'database_unreachable' : 'database_error'
  if (isTimeout(error)) return 'timeout'
  if (context.component === 'external') return 'external_service'
  return 'unexpected'
}

/** Same error at the same place = same fingerprint (numbers and ids are ignored, so repeats group together). */
function computeFingerprint(...parts: string[]): string {
  const normalized = parts.join('|').replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/gi, '#')
  return createHash('sha256').update(normalized).digest('hex').slice(0, FINGERPRINT_LENGTH)
}

export function describeProblem(error: unknown, context: ProblemContext): SystemProblem {
  const where = describeContext(context)
  const message = readMessage(error)
  return {
    fingerprint: computeFingerprint(where, message),
    kind: classifyProblem(error, context),
    summary: `${where}: ${message}`.slice(0, SUMMARY_MAX_LENGTH),
    detail: [`Where: ${where}`, `When: ${new Date().toISOString()}`, '', readStack(error)].join('\n').slice(0, DETAIL_MAX_LENGTH),
  }
}

/** A condition that is not an exception (e.g. a volume almost full); `subject` keeps one alert per thing watched. */
export function describeCondition(kind: ProblemKind, subject: string, summary: string, detail: string): SystemProblem {
  return {
    fingerprint: computeFingerprint(kind, subject),
    kind,
    summary: summary.slice(0, SUMMARY_MAX_LENGTH),
    detail: detail.slice(0, DETAIL_MAX_LENGTH),
  }
}
