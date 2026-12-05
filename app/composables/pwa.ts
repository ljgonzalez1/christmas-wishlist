import type { Ref } from 'vue'
import { canInstallOn, detectPlatform, isStandaloneDisplay, type PlatformInfo } from '~/utils/pwa/platform-detection'
import { capturedPrompt, installedInThisBrowser, promptInstallation, hasInstalledBefore } from '~/utils/pwa/install-prompt'

/** Global open state of the install dialog (any menu can open it). */
export function useInstallDialogOpen(): Ref<boolean> {
  return useState<boolean>('ln-install-open', () => false)
}

/**
 * Installable app (PWA): what this device supports and whether the app is already installed. Nothing is known
 * during server rendering, so the app is assumed installed (nothing offered) until mounted.
 */
export function usePwa() {
  const platformInfo = ref<PlatformInfo>({ platform: 'other', browser: 'other' })
  const isStandalone = ref(true)
  const hasRelatedApp = ref(false)

  async function detectRelatedApp(): Promise<void> {
    const browserNavigator = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> }
    if (!browserNavigator.getInstalledRelatedApps) return
    try {
      hasRelatedApp.value = (await browserNavigator.getInstalledRelatedApps()).length > 0
    }
    catch {
      // Not allowed in this context
    }
  }

  onMounted(() => {
    platformInfo.value = detectPlatform()
    isStandalone.value = isStandaloneDisplay()
    if (isStandalone.value && hasInstalledBefore()) installedInThisBrowser.value = true
    void detectRelatedApp()
  })

  const isInstalled = computed(() => isStandalone.value || installedInThisBrowser.value || hasRelatedApp.value)
  const canPrompt = computed(() => capturedPrompt.value !== null)
  const isSupported = computed(() => canPrompt.value || canInstallOn(platformInfo.value))

  return { platformInfo, isInstalled, canPrompt, isSupported, promptInstallation }
}
