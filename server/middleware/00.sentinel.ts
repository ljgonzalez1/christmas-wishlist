import { isSentinelProcess } from '#server/core/deployment/process-role'
import { LIVENESS_PATH } from '#server/core/http/health-paths'

/** The sentinel container serves nothing but its own liveness check (its port is never published). */
export default defineEventHandler((event) => {
  if (!isSentinelProcess() || (event.path.split('?')[0] ?? '') === LIVENESS_PATH) return
  setResponseStatus(event, 404)
  return 'Not found'
})
