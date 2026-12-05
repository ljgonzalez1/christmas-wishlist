import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { isStartupComplete } from '#server/core/deployment/startup-state'
import { getSiteSettings } from '#server/modules/settings/site-settings-service'
import { isDatabaseAnswering } from '#server/modules/system/database-check'

interface HealthAnswer {
  ok: boolean
  starting?: boolean
  setup?: boolean
  maintenance?: boolean
}

/** Whether the admin closed the site (the settings held in memory: at most one shared read every few seconds). */
async function isUnderMaintenance(): Promise<boolean> {
  try {
    return (await getSiteSettings()).maintenance
  }
  catch {
    return false
  }
}

/**
 * Lightweight check for Docker, proxies, monitors and the browsers' connection monitor. Exposes no internal details.
 * During the setup: healthy. During maintenance: healthy (the container must not be restarted) and marked, without
 * touching the database (members' browsers poll it while they browse their saved copies).
 */
export default defineEventHandler(async (event): Promise<HealthAnswer> => {
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!isStartupComplete()) {
    setResponseStatus(event, 503)
    return { ok: false, starting: true }
  }
  if (!isSetupComplete()) return { ok: true, setup: true }
  if (await isUnderMaintenance()) {
    setResponseHeader(event, 'x-ln-maintenance', '1')
    return { ok: true, maintenance: true }
  }
  if (await isDatabaseAnswering()) return { ok: true }
  setResponseStatus(event, 503)
  return { ok: false }
})
