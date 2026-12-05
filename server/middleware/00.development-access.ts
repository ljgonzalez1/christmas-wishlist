import { DEVELOPMENT_AUTH_CHALLENGE, isDevelopmentAuthorized } from '#server/build/development-server'
import { isHealthPath } from '#server/core/http/health-paths'

/**
 * Development only: with DEV_BASIC_AUTH set, every page and API request asks for that user and password (the dev
 * server's own files ask too, see server/build/development-server). The container's health checks stay open.
 */
export default defineEventHandler((event) => {
  if (!import.meta.dev || isHealthPath(event.path)) return
  if (isDevelopmentAuthorized(getRequestHeader(event, 'authorization'))) return
  setResponseHeader(event, 'www-authenticate', DEVELOPMENT_AUTH_CHALLENGE)
  setResponseStatus(event, 401)
  return 'Authentication required'
})
