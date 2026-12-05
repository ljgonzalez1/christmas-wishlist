import type { PublicSettings } from '#shared/contracts/settings'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { getDeploymentId } from '#server/core/deployment/deployment-identity'
import { isBackupGateActive } from '../backups/backup-gate'
import { buildClientNetwork } from '../infrastructure/client-network'
import { getPushAvailability } from '../push/push-availability'
import { getSiteSettings } from '../settings/site-settings-service'
import { getSystemHealth } from './system-health-service'

let lastPublished: Pick<PublicSettings, 'setupPending' | 'network' | 'system' | 'push' | 'deploymentId'> | null = null

/**
 * Settings anyone may read (nothing sensitive), with the live health, the deployment ID and the API addresses. While
 * a backup or a restore holds the database (16.7.0) the live parts are the last ones published (nothing is
 * measured), and the settings say "maintenance" until the gate's end.
 */
export async function getPublicSettings(): Promise<PublicSettings> {
  const isPending = !isSetupComplete()
  if (isBackupGateActive() && lastPublished) {
    const { pushEnabled: _pushEnabled, ...settings } = await getSiteSettings()
    return { ...settings, ...lastPublished }
  }
  const [{ pushEnabled, ...settings }, system] = await Promise.all([getSiteSettings(), getSystemHealth()])
  const push = await getPushAvailability(pushEnabled)
  const live = { setupPending: isPending, network: buildClientNetwork(), system, push, deploymentId: isPending ? '' : getDeploymentId() }
  lastPublished = live
  return { ...settings, ...live }
}
