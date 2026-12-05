import type { LottieAnimation } from './lottie-format'

const NAME_PATTERN = /^[a-z0-9-]{1,40}$/
const loadingAnimations = new Map<string, Promise<LottieAnimation>>()

async function fetchAnimation(url: string, name: string): Promise<LottieAnimation> {
  // Public files: no cookie needed, also when the assets bucket lives on another host
  const response = await fetch(url, { credentials: 'omit', mode: 'cors' })
  if (!response.ok) throw new Error(`Animation ${name}: HTTP ${response.status}`)
  return await response.json() as LottieAnimation
}

/** lottie-<name>.json of the assets bucket, loaded once per page (the service worker keeps it offline). */
export function loadAnimation(name: string, buildUrl: (file: string) => string): Promise<LottieAnimation> {
  if (!NAME_PATTERN.test(name)) return Promise.reject(new Error(`Invalid animation name: ${name}`))
  const pending = loadingAnimations.get(name) ?? fetchAnimation(buildUrl(`lottie-${name}.json`), name)
  if (!loadingAnimations.has(name)) {
    loadingAnimations.set(name, pending)
    pending.catch(() => loadingAnimations.delete(name))
  }
  return pending
}
