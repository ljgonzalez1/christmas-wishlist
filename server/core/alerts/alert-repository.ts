import { TUNING } from '#shared/config/tuning'
import { ALERTS } from '#shared/config/alerts'
import { getDatabase } from '../database/connection'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import type { SystemProblem } from './system-problem'

/** Every problem ever recorded (open or resolved): the admin's log in Administration → System. */
export interface AlertRecord {
  fingerprint: string
  kind: ProblemKind
  summary: string
  occurrences: number
  firstSeenAt: Date
  lastSeenAt: Date
  resolvedAt: Date | null
}

/** A problem waiting for the admin's next e-mail, with what happened since the last one. */
export interface QueuedProblem {
  fingerprint: string
  kind: ProblemKind
  summary: string
  detail: string
  miniLog: string
  occurrences: number
  firstOccurrences: Date[]
}

const LOG_PAGE_SIZE = TUNING.serverCoreAlertsAlertRepository.LOG_PAGE_SIZE

export async function recordProblemOccurrence(problem: SystemProblem): Promise<void> {
  await getDatabase()`
    INSERT INTO system_alerts (fingerprint, kind, summary, detail)
    VALUES (${problem.fingerprint}, ${problem.kind}, ${problem.summary}, ${problem.detail})
    ON CONFLICT (fingerprint) DO UPDATE
      SET occurrences = system_alerts.occurrences + 1, last_seen_at = now(), kind = EXCLUDED.kind,
          summary = EXCLUDED.summary, detail = EXCLUDED.detail, resolved_at = NULL`
}

/**
 * Adds an occurrence to the e-mail queue: the count always grows, only the first timestamps are kept, and when the
 * queue holds too many different problems the one seen longest ago is dropped (it stays in the admin's log).
 */
export async function queueProblemForMail(fingerprint: string, miniLog: string): Promise<void> {
  await getDatabase().begin(async (transaction) => {
    await transaction`
      INSERT INTO alert_outbox (fingerprint, mini_log) VALUES (${fingerprint}, ${miniLog})
      ON CONFLICT (fingerprint) DO UPDATE
        SET occurrences = alert_outbox.occurrences + 1, last_seen_at = now(),
            first_occurrences = CASE WHEN cardinality(alert_outbox.first_occurrences) < ${ALERTS.timestampsPerProblem}
                                     THEN alert_outbox.first_occurrences || now() ELSE alert_outbox.first_occurrences END`
    await transaction`
      DELETE FROM alert_outbox WHERE fingerprint IN (
        SELECT fingerprint FROM alert_outbox ORDER BY last_seen_at DESC OFFSET ${ALERTS.maxQueuedProblems})`
  })
}

export async function listQueuedProblems(limit: number): Promise<QueuedProblem[]> {
  return await getDatabase()<QueuedProblem[]>`
    SELECT outbox.fingerprint, alert.kind, alert.summary, alert.detail, outbox.mini_log, outbox.occurrences, outbox.first_occurrences
    FROM alert_outbox outbox JOIN system_alerts alert USING (fingerprint)
    ORDER BY outbox.occurrences DESC, outbox.queued_at LIMIT ${limit}`
}

export async function hasQueuedProblems(): Promise<boolean> {
  const [row] = await getDatabase()<{ present: boolean }[]>`SELECT EXISTS (SELECT 1 FROM alert_outbox) AS present`
  return row?.present ?? false
}

/** Sent problems leave the queue (they stay in the log). */
export async function removeQueuedProblems(fingerprints: string[]): Promise<void> {
  if (fingerprints.length) await getDatabase()`DELETE FROM alert_outbox WHERE fingerprint IN ${getDatabase()(fingerprints)}`
}

export interface AlertMailHistory {
  sentLastDay: number
  lastSentAt: Date | null
}

export async function readAlertMailHistory(): Promise<AlertMailHistory> {
  const [row] = await getDatabase()<{ sentLastDay: number, lastSentAt: Date | null }[]>`
    SELECT count(*) FILTER (WHERE sent_at > now() - interval '1 day')::int AS sent_last_day, max(sent_at) AS last_sent_at
    FROM alert_mails`
  return { sentLastDay: row?.sentLastDay ?? 0, lastSentAt: row?.lastSentAt ?? null }
}

export async function recordAlertMail(problemCount: number): Promise<void> {
  await getDatabase()`INSERT INTO alert_mails (problem_count) VALUES (${problemCount})`
}

export async function resolveProblem(fingerprint: string): Promise<void> {
  await getDatabase()`UPDATE system_alerts SET resolved_at = now() WHERE fingerprint = ${fingerprint} AND resolved_at IS NULL`
}

/** One problem of the log with its detail (where, when, stack of the last occurrence), or null. */
export async function findProblem(fingerprint: string): Promise<(AlertRecord & { detail: string }) | null> {
  const [row] = await getDatabase()<(AlertRecord & { detail: string })[]>`
    SELECT fingerprint, kind, summary, detail, occurrences, first_seen_at, last_seen_at, resolved_at
    FROM system_alerts WHERE fingerprint = ${fingerprint}`
  return row ?? null
}

/** Open problems first, then the history. */
export async function listProblemLog(): Promise<AlertRecord[]> {
  return await getDatabase()<AlertRecord[]>`
    SELECT fingerprint, kind, summary, occurrences, first_seen_at, last_seen_at, resolved_at
    FROM system_alerts ORDER BY resolved_at IS NOT NULL, last_seen_at DESC LIMIT ${LOG_PAGE_SIZE}`
}
