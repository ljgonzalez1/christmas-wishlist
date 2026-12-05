import { resolveRequestLocale } from '#server/core/i18n/request-locale'
import { buildWebManifest, type WebManifest } from '#server/modules/site-files/web-manifest'

/**
 * The installable app's manifest in the requester's language (icons from the site CDN); 16.11.0: `?variant=admin`
 * (linked while the admin is signed in) with the admin's icons.
 */
export default defineEventHandler((event): WebManifest => {
  setResponseHeaders(event, { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=3600' })
  appendResponseHeader(event, 'vary', 'Cookie, Accept-Language')
  return buildWebManifest(resolveRequestLocale(event), getQuery(event).variant === 'admin' ? 'admin' : 'member')
})
