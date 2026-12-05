import { getAppConfig } from '#server/core/config/app-config'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { waitForStartup } from '#server/core/deployment/startup-state'
import { HTTP } from '#shared/config/http'
import { ForbiddenError, NotFoundError, PayloadTooLargeError, ServiceUnavailableError } from '#server/core/errors/app-errors'
import { convertToHttpError } from '#server/core/http/api-handler'
import { isHealthPath } from '#server/core/http/health-paths'
import { isSameSiteOrigin } from '#server/core/http/origins'
import { enforceLocalRateLimit } from '#server/core/security/rate-limit'
import { INTERNAL_API_BASE, INTERNAL_API_PREFIX, INTERNAL_CDN_PREFIX } from '#shared/network/internal-paths'
import { isPathInside } from '#shared/network/paths'
import { isInternalPath } from '#shared/network/surfaces'
import { createGateMaintenanceError, isBackupGateActive, trackGatedRequest } from '#server/modules/backups/backup-gate'

/**
 * Guard for the API and the files (their internal paths: every public entry is renamed to them before this runs):
 * waits for start-up, answers only the setup while it is pending, applies a coarse per-IP limit, refuses oversized
 * bodies before reading them and blocks cross-site requests that use the session cookie (X-Requested-With required
 * and a same-site Origin; bearer requests are exempt).
 */
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const CSRF_HEADER_VALUE = 'lista-navidena'
const ASSETS_PATH = `${INTERNAL_CDN_PREFIX}/assets/`
/** What answers while the first-run setup is pending: the setup's API, the public settings and the system's files
 *  (with their list, which the installed app reads to refresh them) */
const SETUP_OPEN_PATHS = [`${INTERNAL_API_BASE}/setup/`, `${INTERNAL_API_BASE}/settings`, `${INTERNAL_API_BASE}/site-assets`, ASSETS_PATH]

/**
 * What still answers while a backup or a restore holds the database (16.7.0), all from memory: the public settings
 * (they say "maintenance"), the session of the admin who started the job, the job's progress and log, and the
 * system's files. Everything else is answered "maintenance" without starting any transaction.
 */
const GATE_OPEN_PATHS = [`${INTERNAL_API_BASE}/settings`, `${INTERNAL_API_BASE}/site-assets`, `${INTERNAL_API_BASE}/auth/session`, `${INTERNAL_API_BASE}/admin/backups/job`]

function isGateOpenPath(path: string): boolean {
  return GATE_OPEN_PATHS.includes(path) || path.startsWith(ASSETS_PATH)
}

function assertGateOpen(event: Parameters<typeof getRequestHeader>[0], path: string): void {
  if (!isBackupGateActive() || isGateOpenPath(path)) {
    if (!isGateOpenPath(path)) trackGatedRequest(listener => event.node.res.once('close', listener))
    return
  }
  throw createGateMaintenanceError()
}

/** Sent by a closing page (navigator.sendBeacon cannot add headers): only its same-site origin is required. */
const CLOSING_PATH = `${INTERNAL_API_BASE}/auth/closing`

function isSetupOpenPath(path: string): boolean {
  return SETUP_OPEN_PATHS.some(open => (open.endsWith('/') ? path.startsWith(open) : path === open))
}

function assertSameSiteRequest(event: Parameters<typeof getRequestHeader>[0], path: string): void {
  if ((getRequestHeader(event, 'authorization') ?? '').startsWith('Bearer ')) return
  if (path === CLOSING_PATH) {
    const origin = getRequestHeader(event, 'origin')
    if (!origin || !isSameSiteOrigin(event, origin)) throw new ForbiddenError('errors.origin')
    return
  }
  if (getRequestHeader(event, 'x-requested-with') !== CSRF_HEADER_VALUE) throw new ForbiddenError('errors.csrf')
  const origin = getRequestHeader(event, 'origin')
  if (origin && !isSameSiteOrigin(event, origin)) throw new ForbiddenError('errors.origin')
}

/** A backup from the admin's computer (16.7.0) is streamed to disk, up to its own limit */
const BACKUP_UPLOAD_PATH = `${INTERNAL_API_BASE}/admin/backups/upload`
const MEGABYTE = 1024 * 1024

function assertBodySize(event: Parameters<typeof getRequestHeader>[0], path: string): void {
  const declaredBytes = Number(getRequestHeader(event, 'content-length') ?? 0)
  if (path === BACKUP_UPLOAD_PATH) {
    if (declaredBytes > getAppConfig().BACKUP_UPLOAD_MAX_MB * MEGABYTE) throw new PayloadTooLargeError('errors.dataTooLarge')
    return
  }
  const isMultipart = (getRequestHeader(event, 'content-type') ?? '').startsWith('multipart/form-data')
  if (declaredBytes > (isMultipart ? HTTP.multipartBodyMaxBytes : HTTP.jsonBodyMaxBytes)) throw new PayloadTooLargeError('errors.dataTooLarge')
}

function limitRequestRate(event: Parameters<typeof getRequestHeader>[0], path: string): void {
  const windowMs = HTTP.rateWindowMs
  if (path.startsWith(ASSETS_PATH)) enforceLocalRateLimit(event, { name: 'site-assets', limit: HTTP.siteAssetRequestsPerWindow, windowMs })
  else if (isPathInside(path, INTERNAL_CDN_PREFIX)) enforceLocalRateLimit(event, { name: 'media', limit: HTTP.mediaRequestsPerWindow, windowMs })
  else enforceLocalRateLimit(event, { name: 'global', limit: HTTP.apiRequestsPerWindow, windowMs })
}

async function guardRequest(event: Parameters<typeof getRequestHeader>[0], path: string): Promise<void> {
  if (!(await waitForStartup(HTTP.startupWaitMs))) throw new ServiceUnavailableError('errors.starting', { retryAfter: HTTP.startupRetryAfterSeconds })
  // 16.11.2: the app's own calls (server rendering a page) were counted against the person's address: a family
  // behind one router ran out of requests, and photos and pages then failed
  if (!event.context.isInternalCall) limitRequestRate(event, path)
  if (!isSetupComplete() && !isSetupOpenPath(path)) throw new ServiceUnavailableError('errors.setupPending', { retryAfter: HTTP.startupRetryAfterSeconds })
  assertGateOpen(event, path)
  if (!isPathInside(path, INTERNAL_API_PREFIX)) return
  if (!path.startsWith(`${INTERNAL_API_BASE}/`)) throw new NotFoundError('errors.apiVersion')
  if (!MUTATING_METHODS.has(event.method)) return
  assertBodySize(event, path)
  assertSameSiteRequest(event, path)
}

export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0] ?? '/'
  if (!isInternalPath(path) || event.method === 'OPTIONS' || isHealthPath(path)) return
  try {
    await guardRequest(event, path)
  }
  catch (error) {
    throw convertToHttpError(event, error)
  }
})
