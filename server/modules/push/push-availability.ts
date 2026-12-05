import type { PushAvailability } from '#shared/contracts/settings'
import { isSetupComplete } from '#server/core/config/bootstrap-file'
import { describeError, logger } from '#server/core/logging/logger'
import { getVapidKeys } from './vapid-keys'

/** What browsers need to subscribe: only when the admin turned push on (the key is made the first time). */
export async function getPushAvailability(isEnabled: boolean): Promise<PushAvailability> {
  if (!isEnabled || !isSetupComplete()) return { enabled: false, publicKey: '' }
  try {
    return { enabled: true, publicKey: (await getVapidKeys()).publicKey }
  }
  catch (error) {
    logger.warn('web push keys unavailable', { error: describeError(error) })
    return { enabled: false, publicKey: '' }
  }
}
