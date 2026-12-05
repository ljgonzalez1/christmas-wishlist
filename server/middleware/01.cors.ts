import { resolveCorsOrigin } from '#server/core/http/origins'

/**
 * CORS for the whole site, from the setup's list (automatic, edited, or "*"). Listed origins may send the session
 * cookie (Access-Control-Allow-Credentials); "*" never may. Preflights are answered here.
 */
const ALLOWED_HEADERS = 'authorization, content-type, x-requested-with, x-client-instance, x-token-mode, x-setup-code, x-ln-device-only, x-ln-request-key'
const ALLOWED_METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS'
const ANY_ORIGIN = '*'

export default defineEventHandler((event) => {
  appendResponseHeader(event, 'vary', 'Origin')
  const allowedOrigin = resolveCorsOrigin(getRequestHeader(event, 'origin'))
  if (allowedOrigin) setResponseHeaders(event, { 'access-control-allow-origin': allowedOrigin, 'access-control-expose-headers': 'retry-after, x-deployment-id, x-ln-maintenance' })
  if (allowedOrigin && allowedOrigin !== ANY_ORIGIN) setResponseHeader(event, 'access-control-allow-credentials', 'true')
  if (event.method !== 'OPTIONS' || !getRequestHeader(event, 'access-control-request-method')) return
  if (allowedOrigin) {
    setResponseHeaders(event, { 'access-control-allow-methods': ALLOWED_METHODS, 'access-control-allow-headers': ALLOWED_HEADERS, 'access-control-max-age': 600 })
  }
  setResponseStatus(event, 204)
  return ''
})
