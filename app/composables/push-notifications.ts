import { canAskWithoutGesture, isSubscribedWithKey, readPushReadiness, decodeApplicationServerKey, type PushReadiness } from '~/utils/pwa/push-support'
import { usePushService } from './services'
import { useSiteSettings } from './site-settings'

export type PushOutcome = 'enabled' | 'blocked' | 'failed' | 'unavailable'

/**
 * Web push on this device: whether it can work here, the permission, subscribing (with the site's VAPID key) and
 * telling the server. Browser-only state, read after mounting (never during server rendering or hydration).
 */
export function usePushNotifications() {
  const settings = useSiteSettings()
  const pushService = usePushService()
  const readiness = ref<PushReadiness>('unsupported')
  const permission = ref<NotificationPermission>('default')
  const isSubscribed = ref(false)
  const isEnabledBySite = computed(() => settings.value.push.enabled && !!settings.value.push.publicKey)

  async function readSubscription(): Promise<PushSubscription | null> {
    const registration = await navigator.serviceWorker.ready
    return await registration.pushManager.getSubscription()
  }

  async function refreshState(): Promise<void> {
    readiness.value = readPushReadiness()
    if (readiness.value !== 'ready') return
    permission.value = Notification.permission
    isSubscribed.value = permission.value === 'granted' && !!(await readSubscription().catch(() => null))
  }

  /** Subscribes (asking for permission when needed) and registers this browser with the server. */
  async function subscribe(): Promise<PushOutcome> {
    if (readPushReadiness() !== 'ready' || !isEnabledBySite.value) return 'unavailable'
    const answer = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    permission.value = answer
    if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'failed'
    try {
      const registration = await navigator.serviceWorker.ready
      let subscription = await registration.pushManager.getSubscription()
      if (subscription && !isSubscribedWithKey(subscription, settings.value.push.publicKey)) {
        await subscription.unsubscribe()
        subscription = null
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeApplicationServerKey(settings.value.push.publicKey) })
      await pushService.saveSubscription(subscription.toJSON())
      isSubscribed.value = true
      return 'enabled'
    }
    catch {
      return 'failed'
    }
  }

  /** Stops notifications on this device (also on sign-out, so a shared device stops receiving them). */
  async function unsubscribe(): Promise<void> {
    const subscription = await readSubscription().catch(() => null)
    if (subscription) {
      await pushService.removeSubscription(subscription.endpoint).catch(() => undefined)
      await subscription.unsubscribe().catch(() => false)
    }
    isSubscribed.value = false
  }

  return { readiness, permission, isSubscribed, isEnabledBySite, refreshState, subscribe, unsubscribe, canAskWithoutGesture }
}
