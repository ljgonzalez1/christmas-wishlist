import type { MessageKey } from '#shared/i18n/message-types'
import type { PlatformInfo, PwaPlatform } from './platform-detection'

/** Platforms with their own instructions, in tab order. */
export const INSTALL_PLATFORMS: readonly { platform: PwaPlatform, label: string }[] = [
  { platform: 'android', label: 'Android' },
  { platform: 'ios', label: 'iPhone' },
  { platform: 'ipados', label: 'iPad' },
  { platform: 'macos', label: 'Mac' },
  { platform: 'windows', label: 'Windows' },
  { platform: 'linux', label: 'Linux' },
  { platform: 'chromeos', label: 'ChromeOS' },
]

/** iPhone and iPad: Safari only, one short action per step */
const IOS_STEPS: readonly MessageKey[] = ['install.iosSafariOnly', 'install.iosShare', 'install.iosAdd', 'install.iosConfirm']
const IPADOS_STEPS: readonly MessageKey[] = ['install.iosSafariOnly', 'install.ipadosShare', 'install.iosAdd', 'install.iosConfirm']

const DESKTOP_STEPS: Partial<Record<PwaPlatform, MessageKey[]>> = {
  macos: ['install.macosSafari', 'install.macosChrome'],
  windows: ['install.windows'],
  linux: ['install.linux'],
}

function listAndroidSteps(isThisDevice: boolean, device: PlatformInfo): MessageKey[] {
  if (isThisDevice && device.browser === 'samsung') return ['install.androidSamsung']
  if (isThisDevice && device.browser === 'firefox') return ['install.androidFirefox']
  return ['install.androidChrome', 'install.androidSamsung']
}

/**
 * The steps to install the app on a platform. On the visitor's own device the steps follow its browser (desktop
 * Firefox cannot install web apps; Samsung Internet has its own menu).
 */
export function listInstallSteps(selected: PwaPlatform, device: PlatformInfo): MessageKey[] {
  const isThisDevice = selected === device.platform
  if (selected === 'android') return listAndroidSteps(isThisDevice, device)
  if (selected === 'ios') return [...IOS_STEPS]
  if (selected === 'ipados') return [...IPADOS_STEPS]
  if (selected === 'chromeos') return ['install.chromeos']
  const desktopSteps = DESKTOP_STEPS[selected]
  if (!desktopSteps) return ['install.generic']
  return isThisDevice && device.browser === 'firefox' ? ['install.firefoxDesktop'] : desktopSteps
}
