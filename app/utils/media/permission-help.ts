import type { MessageKey } from '#shared/i18n/message-types'
import { isAppleTouchDevice } from '../viewport'

/** Where this device keeps the camera permission, so a refusal can be explained in one short sentence. */
export function selectCameraDeniedKey(browserNavigator: Navigator): MessageKey {
  if (isAppleTouchDevice(browserNavigator)) return 'camera.deniedIos'
  if (/Android/i.test(browserNavigator.userAgent)) return 'camera.deniedAndroid'
  return 'camera.deniedDesktop'
}

/** true when the browser already knows the camera is blocked for this site (asking again would fail silently). */
export async function isCameraBlocked(): Promise<boolean> {
  try {
    const status = await navigator.permissions?.query({ name: 'camera' as PermissionName })
    return status?.state === 'denied'
  }
  catch {
    // Browsers that cannot answer simply ask when the camera opens
    return false
  }
}
