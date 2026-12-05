import { waitForStartup } from '#server/core/deployment/startup-state'
import { NotFoundError } from '#server/core/errors/app-errors'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readPageOrigin } from '#server/core/http/page-origin'
import { buildServiceWorker } from '#server/modules/site-files/service-worker'

/**
 * While developing (`nuxt dev`) there is no service worker: one installed earlier on this host (a production build
 * served at the same address) would keep answering the dev server's files from its copies. This one removes itself:
 * it deletes every cache, unregisters and reloads the open pages, which then load straight from the dev server.
 */
const SELF_REMOVING_WORKER = `/* Lista Navideña — development: no service worker (this one removes any earlier one) */
self.addEventListener('install', function () { self.skipWaiting() })
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    for (const name of await caches.keys()) await caches.delete(name)
    await self.registration.unregister()
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(function () {})
  })())
})
`

/** The service worker; checked by the browser on every navigation (no-cache). */
export default defineApiHandler(async (event) => {
  setResponseHeaders(event, {
    'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-cache, max-age=0', 'service-worker-allowed': '/',
    'x-content-type-options': 'nosniff',
  })
  if (import.meta.dev) return SELF_REMOVING_WORKER
  await waitForStartup(20_000)
  const body = await buildServiceWorker(readPageOrigin(event))
  if (!body) throw new NotFoundError()
  return body
})
