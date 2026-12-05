import type { ApiClient } from '../api/api-client'

/** This browser's web push subscription for the signed-in person. */
export interface PushService {
  saveSubscription(subscription: PushSubscriptionJSON): Promise<{ devices: number }>
  removeSubscription(endpoint: string): Promise<void>
  sendTest(): Promise<{ delivered: number }>
}

export function createPushService(api: ApiClient): PushService {
  return {
    saveSubscription: subscription => api.post<{ devices: number }>('/me/push-subscriptions', subscription),
    removeSubscription: async (endpoint) => {
      await api.delete<{ removed: true }>('/me/push-subscriptions', { endpoint })
    },
    sendTest: () => api.post<{ delivered: number }>('/me/push-subscriptions/test', {}),
  }
}
