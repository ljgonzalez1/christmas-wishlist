import type { AdminStats, AdminSystemInfo, DatabaseStatus, SystemAlertDetail, SystemAlertView } from '#shared/contracts/admin'
import { APP_VERSION } from '#shared/constants/app'
import { findProblem, listProblemLog, resolveProblem, type AlertRecord } from '#server/core/alerts/alert-repository'
import { getDatabase } from '#server/core/database/connection'
import { getCurrentDeployment } from '#server/core/deployment/deployment-identity'
import { NotFoundError } from '#server/core/errors/app-errors'
import { listLogFileViews } from '../logs/log-publication-service'
import { readProblemLog } from '../logs/problem-log-reader'
import { measureVolumes } from './storage-watch'
import { getSystemHealth } from './system-health-service'
import { readAdminStats, readDatabaseStatus } from './system-repository'

export async function getAdminStats(): Promise<AdminStats> {
  return await readAdminStats(getDatabase())
}

async function readDatabaseStatusSafely(): Promise<DatabaseStatus> {
  try {
    return await readDatabaseStatus(getDatabase())
  }
  catch {
    return { up: false, version: null, sizeBytes: null }
  }
}

function describeAlert(problem: AlertRecord): SystemAlertView {
  return {
    fingerprint: problem.fingerprint,
    kind: problem.kind,
    summary: problem.summary,
    occurrences: problem.occurrences,
    firstSeenAt: problem.firstSeenAt.toISOString(),
    lastSeenAt: problem.lastSeenAt.toISOString(),
    resolvedAt: problem.resolvedAt?.toISOString() ?? null,
  }
}

async function listAlertLog(): Promise<SystemAlertView[]> {
  try {
    return (await listProblemLog()).map(describeAlert)
  }
  catch {
    return []
  }
}

/** One problem for its window: what is stored about it and its lines in the log. */
export async function getSystemAlertDetail(fingerprint: string): Promise<SystemAlertDetail> {
  const problem = await findProblem(fingerprint)
  if (!problem) throw new NotFoundError()
  return { alert: describeAlert(problem), detail: problem.detail, log: await readProblemLog(fingerprint) }
}

/** Health of the database and the photo folder, disk usage, the problem log, deployment identity and log files. */
export async function getAdminSystemInfo(): Promise<AdminSystemInfo> {
  const [status, database, alerts, files, volumes] = await Promise.all([
    getSystemHealth(), readDatabaseStatusSafely(), listAlertLog(), listLogFileViews(), measureVolumes(),
  ])
  const deployment = getCurrentDeployment()
  return {
    status,
    alerts,
    database,
    storage: { up: status.reason !== 'storage', volumes },
    deployment: {
      id: deployment?.id ?? '',
      codeHash: deployment?.codeHash ?? '',
      schemaHash: deployment?.schemaHash ?? '',
      firstSeenAt: deployment?.since.toISOString() ?? null,
    },
    version: APP_VERSION,
    uptimeSeconds: Math.round(process.uptime()),
    logs: { files, bytes: files.reduce((sum, file) => sum + file.bytes, 0) },
  }
}

/** The admin marks a problem as dealt with (it reopens if it happens again). */
export async function dismissSystemAlert(fingerprint: string): Promise<void> {
  await resolveProblem(fingerprint)
}
