import { createHash } from 'node:crypto'
import { ServiceUnavailableError } from '#server/core/errors/app-errors'
import type { AuthContext } from '../auth/auth-context'

/**
 * The gate a backup or a restore closes in front of the database (16.7.0): while it is closed every request that
 * would read or write the database is answered "maintenance" (no transaction starts), and only the admin can still
 * follow the job (status and log), recognised from memory, without touching the database.
 *
 * The gate ALWAYS carries its own end: past it the gate is open again by itself, whatever happened to the job
 * (stuck, crashed, a bug). Nothing here can leave the site closed for good.
 */
export type GatePhase = 'backup' | 'restore'

interface GateState {
  phase: GatePhase
  jobId: string
  startedAt: number
  /** Instant (ms) when the gate opens by itself */
  deadline: number
}

let gate: GateState | null = null
const MAX_ADMIN_SESSIONS = 20
/** A session seen longer ago than this is not trusted from memory */
const ADMIN_SESSION_MEMORY_MS = 12 * 3_600_000
const adminSessions = new Map<string, { auth: AuthContext, seenAt: number }>()
let requestsInFlight = 0

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Whether the gate is closed now (an expired gate counts as open). */
export function isBackupGateActive(now = Date.now()): boolean {
  return gate !== null && now < gate.deadline
}

export function describeBackupGate(): { phase: GatePhase, jobId: string, startedAt: number, deadline: number } | null {
  return isBackupGateActive() && gate ? { ...gate } : null
}

const GATE_RETRY_SECONDS = 20

/**
 * The "maintenance" answer while the gate is closed (the page then shows its saved copies). 16.11.1: also what a
 * member's session check gets meanwhile, instead of "no session": nobody is signed out by a backup.
 */
export function createGateMaintenanceError(): ServiceUnavailableError {
  const current = describeBackupGate()
  return new ServiceUnavailableError('errors.maintenance', {
    maintenance: true, maintenanceMessage: null, maintenanceUntil: new Date(current?.deadline ?? Date.now()).toISOString(),
    maintenanceReason: current?.phase ?? null, retryAfter: GATE_RETRY_SECONDS,
  })
}

/** Closes the gate until `deadline` (ms), at the latest. */
export function closeBackupGate(phase: GatePhase, jobId: string, deadline: number): void {
  gate = { phase, jobId, startedAt: Date.now(), deadline }
}

/** Opens the gate (only the job that closed it, so a late call of an old job never opens another's gate). */
export function openBackupGate(jobId: string): void {
  if (gate?.jobId === jobId) gate = null
}

/**
 * The admin's sessions seen lately (verified against the database at that moment), held as hashes of their tokens:
 * while the gate is closed they are recognised from here, so an admin who was signed in keeps following the job
 * (status and log) without the database. Nobody else is recognised, and nothing is remembered for impersonation.
 */
export function rememberAdminSession(token: string, auth: AuthContext): void {
  if (auth.account.role !== 'admin' || auth.impersonator) return
  const tokenHash = hashToken(token)
  adminSessions.delete(tokenHash)
  adminSessions.set(tokenHash, { auth, seenAt: Date.now() })
  while (adminSessions.size > MAX_ADMIN_SESSIONS) adminSessions.delete(adminSessions.keys().next().value!)
}

/** The admin's session when this token is one of theirs seen lately (and not expired); null for anyone else. */
export function findGateAdmin(token: string): AuthContext | null {
  const seen = adminSessions.get(hashToken(token))
  if (!seen || seen.auth.expiresAt.getTime() <= Date.now() || Date.now() - seen.seenAt > ADMIN_SESSION_MEMORY_MS) return null
  return seen.auth
}

/** Requests that already passed the gate and are still running (the freeze waits for them to finish). */
export function trackGatedRequest(onDone: (listener: () => void) => void): void {
  requestsInFlight++
  let isDone = false
  onDone(() => {
    if (isDone) return
    isDone = true
    requestsInFlight = Math.max(0, requestsInFlight - 1)
  })
}

export function countRequestsInFlight(): number {
  return requestsInFlight
}

/** Waits at most `timeoutMs` for the requests already inside to finish. @returns whether they all finished */
export async function waitForRequestsToDrain(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (requestsInFlight > 0) {
    if (Date.now() >= deadline) return false
    await new Promise(resolve => setTimeout(resolve, 100).unref())
  }
  return true
}
