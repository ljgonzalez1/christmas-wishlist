/**
 * The app's OWN internal routes, never public addresses: the API and the files answer publicly only at the
 * entries chosen in .env and the setup, which the server renames to these (server/plugins/00.public-paths).
 * A request reaching them directly is refused unless it comes from the app itself (server rendering, the
 * watchdog with its key, or this machine's own health check). They start with "_", which no username can.
 */
export const INTERNAL_API_PREFIX = '/_api'
/** Where the API's routes live (server/api/v1 → /_api/v1/…) */
export const INTERNAL_API_BASE = `${INTERNAL_API_PREFIX}/v1`
/** /_cdn/<bucket role>/<key> (server/routes/_cdn) */
export const INTERNAL_CDN_PREFIX = '/_cdn'
/** Header carrying the internal key (server rendering and the watchdog) */
export const INTERNAL_CALL_HEADER = 'x-ln-internal'
