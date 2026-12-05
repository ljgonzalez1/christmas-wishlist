import { decodeBase64Url } from '~/utils/base64url'
import { isAppleTouchDevice } from '~/utils/viewport'
import { isStandaloneDisplay } from './platform-detection'

export type PushReadiness = 'ready' | 'needsInstall' | 'unsupported'

/** iPhone and iPad deliver web push only to the app added to the home screen (iOS/iPadOS 16.4+). */
export function readPushReadiness(): PushReadiness {
  if (typeof window === 'undefined' || !window.isSecureContext) return 'unsupported'
  if (isAppleTouchDevice(navigator) && !isStandaloneDisplay()) return 'needsInstall'
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'ready' : 'unsupported'
}

/** Chromium browsers show their own (quiet) permission prompt without a tap; Safari and Firefox need one. */
export function canAskWithoutGesture(): boolean {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands ?? []
  return !isAppleTouchDevice(navigator) && brands.some(entry => /Chromium/i.test(entry.brand))
}

function readKeyBytes(subscription: PushSubscription): Uint8Array | null {
  const key = subscription.options?.applicationServerKey
  return key ? new Uint8Array(key) : null
}

/** A subscription made with another key (the server's VAPID keys were replaced) must be made again. */
export function isSubscribedWithKey(subscription: PushSubscription, publicKey: string): boolean {
  const current = readKeyBytes(subscription)
  const expected = new Uint8Array(decodeBase64Url(publicKey))
  return !current || (current.length === expected.length && current.every((byte, index) => byte === expected[index]))
}

/** Signing out: the server forgets this browser (while the session still exists) and the browser unsubscribes. */
export async function forgetPushSubscription(removeOnServer: (endpoint: string) => Promise<void>): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager?.getSubscription()
  if (!subscription) return
  await removeOnServer(subscription.endpoint).catch(() => undefined)
  await subscription.unsubscribe().catch(() => false)
}

export function decodeApplicationServerKey(publicKey: string): ArrayBuffer {
  return decodeBase64Url(publicKey)
}
