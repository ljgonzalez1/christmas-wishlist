import { INTERNAL_API_BASE } from '#shared/network/internal-paths'

/**
 * Health endpoints, at the internal API (the Docker health check calls them from inside the container; the API
 * entries chosen in the setup reach them too: <entry>/health): exempt from host checks, start-up waits, sessions
 * and request logs (they expose nothing).
 */
export const HEALTH_PATH = `${INTERNAL_API_BASE}/health`
export const LIVENESS_PATH = `${INTERNAL_API_BASE}/health/live`

export function isHealthPath(path: string): boolean {
  const bare = path.split('?')[0] ?? ''
  return bare === HEALTH_PATH || bare === LIVENESS_PATH
}
