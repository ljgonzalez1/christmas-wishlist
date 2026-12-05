import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { TUNING } from '#shared/config/tuning'
import { REQUEST_KEY_HEADER, isRequestKey } from '#shared/http/request-key'
import { ConflictError } from '../errors/app-errors'
import { SESSION_COOKIE } from './cookie-names'

/**
 * A write sent twice is applied once (16.10.3). The browser gives every write a key, the same for every address it
 * tries and for a retry of the same form: when an answer is lost (a slow upload that times out, a connection cut
 * after the server got the request) and the request arrives again, it gets the first one's answer instead of
 * creating a second gift, photo or reservation. Answers are kept in memory for a while, per session; a write that
 * failed is not kept (trying again is then a real new try).
 * 16.13.1: the key belongs to the signed-in session (not to the token's text, which renewing changes) and to ONE
 * operation: the same key sent to another route, or with another JSON body, is refused (409) instead of getting the
 * other write's answer. What survives a failure after the save, or a restart, is in created-once.ts.
 */
const KEEP_MS = TUNING.serverCoreHttpRequestReplay.KEEP_MS
const MAX_KEPT = TUNING.serverCoreHttpRequestReplay.MAX_KEPT

interface Outcome {
  status: number
  body: unknown
}

interface KeptOutcome {
  settled: Promise<Outcome>
  keptUntil: number
  /** "POST /gifts": the method and the route below the API's version, the same at every address of the API */
  operation: string
  /** The JSON body's length (a form with files is told apart by its route only: its boundary changes per try) */
  fingerprint: string
}

interface RequestIdentity {
  scope: string
  operation: string
  fingerprint: string
}

const outcomes = new Map<string, KeptOutcome>()

/** The route below the API's version ("/gifts/…"), whatever address or prefix it came through. */
function readLogicalPath(event: H3Event): string {
  const path = (event.path ?? '').split('?')[0] ?? ''
  const versionAt = path.indexOf('/v1/')
  return versionAt >= 0 ? path.slice(versionAt + 3) : path
}

/** Who sent it: the signed-in session and account (stable when the token is renewed), else the token itself. */
function readHolder(event: H3Event): string {
  const auth = event.context?.auth
  if (auth) return `session:${auth.sessionId}:${auth.account.id}`
  return `token:${getRequestHeader(event, 'authorization') ?? getCookie(event, SESSION_COOKIE) ?? ''}`
}

/** The identity of this keyed write, or null when it carries no key. */
function readRequestIdentity(event: H3Event): RequestIdentity | null {
  const key = getRequestHeader(event, REQUEST_KEY_HEADER)
  if (!isRequestKey(key)) return null
  const contentType = (getRequestHeader(event, 'content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  return {
    scope: createHash('sha256').update(`${readHolder(event)}\n${key}`).digest('base64url'),
    operation: `${event.method} ${readLogicalPath(event)}`,
    fingerprint: contentType === 'application/json' ? `json:${getRequestHeader(event, 'content-length') ?? ''}` : contentType,
  }
}

function forgetOldOutcomes(now: number): void {
  for (const [scope, kept] of outcomes) {
    if (kept.keptUntil > now && outcomes.size <= MAX_KEPT) break
    outcomes.delete(scope)
  }
}

/** Runs the write once per key: a repeated request waits for the first one and gets the same status and body. */
export async function runWriteOnce<TResult>(event: H3Event, write: () => Promise<TResult>): Promise<TResult> {
  const identity = readRequestIdentity(event)
  if (!identity) return await write()
  const { scope } = identity
  const now = Date.now()
  forgetOldOutcomes(now)
  const kept = outcomes.get(scope)
  if (kept && kept.keptUntil > now) {
    if (kept.operation !== identity.operation || kept.fingerprint !== identity.fingerprint) throw new ConflictError('errors.requestKeyReused')
    const outcome = await kept.settled
    setResponseStatus(event, outcome.status)
    setResponseHeader(event, 'x-ln-replayed', '1')
    return outcome.body as TResult
  }
  const settled = write().then(body => ({ status: event.node.res.statusCode, body }))
  outcomes.set(scope, { settled, keptUntil: now + KEEP_MS, operation: identity.operation, fingerprint: identity.fingerprint })
  settled.catch(() => outcomes.delete(scope))
  return (await settled).body as TResult
}

/** For tests: forget every kept answer. */
export function forgetReplayOutcomes(): void {
  outcomes.clear()
}
