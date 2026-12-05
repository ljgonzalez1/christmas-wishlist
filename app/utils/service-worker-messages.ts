/** How long the page waits for the service worker's answer before going on without it */
export const SERVICE_WORKER_ANSWER_MS = 2000

/**
 * A message to the service worker that controls this page, with its answer (16.13.0; 16.13.1: the only copy of this
 * exchange). Null when there is no worker, or it does not answer within `timeoutMs` (it never blocks the page).
 */
export function askServiceWorker<TAnswer = Record<string, unknown>>(message: Record<string, unknown>, timeoutMs = SERVICE_WORKER_ANSWER_MS): Promise<TAnswer | null> {
  const worker = typeof navigator === 'undefined' ? null : navigator.serviceWorker?.controller
  if (!worker) return Promise.resolve(null)
  const channel = new MessageChannel()
  return new Promise<TAnswer | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs)
    channel.port1.onmessage = (event: MessageEvent<TAnswer>) => {
      clearTimeout(timer)
      resolve(event.data)
    }
    worker.postMessage(message, [channel.port2])
  })
}
