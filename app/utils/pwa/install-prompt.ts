import { readStoredValue, writeStoredValue } from '../site-storage'

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const INSTALLED_KEY = 'ln-installed'

/** Captured as early as possible by the PWA plugin (Chromium fires the event right after load). */
export const capturedPrompt = shallowRef<BeforeInstallPromptEvent | null>(null)
export const installedInThisBrowser = ref(false)

export function listenForInstallEvents(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    capturedPrompt.value = event as BeforeInstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installedInThisBrowser.value = true
    capturedPrompt.value = null
    writeStoredValue('local', INSTALLED_KEY, '1')
  })
}

export function hasInstalledBefore(): boolean {
  return readStoredValue('local', INSTALLED_KEY) === '1'
}

/** Opens the browser's own install dialog when it offered one. */
export async function promptInstallation(): Promise<InstallOutcome> {
  const promptEvent = capturedPrompt.value
  if (!promptEvent) return 'unavailable'
  await promptEvent.prompt()
  const choice = await promptEvent.userChoice
  capturedPrompt.value = null
  if (choice.outcome === 'accepted') installedInThisBrowser.value = true
  return choice.outcome
}
