import { timingSafeEqual } from 'node:crypto'
import type { Plugin } from 'vite'

/**
 * Development only (`nuxt dev`): every file the dev server sends is marked "never store" and "depends on Accept".
 *
 * The dev server answers the SAME address with a stylesheet to a <link> and with a JavaScript module to an import
 * (/_nuxt/assets/css/main.css). A browser cache, a service worker or a caching reverse proxy (Cloudflare caches .css
 * and .js by extension) that keeps one answer and gives it for the other breaks the page: "Expected a JavaScript
 * module script but the server responded with a MIME type of text/css", then "Failed to fetch dynamically imported
 * module … entry.js", the app never starts, no style, no icons, no sign-in. Production files have hashed names and
 * one type each, so they keep their year-long caching.
 */
/**
 * DEV_BASIC_AUTH="user:password" (development only): the whole dev server — its files and the app — asks for that
 * user and password (HTTP Basic), for a dev server reachable from a network. Empty: open, like production.
 */
export function isDevelopmentAuthorized(authorization: string | undefined, expected = process.env.DEV_BASIC_AUTH ?? ''): boolean {
  if (!expected) return true
  if (!authorization?.startsWith('Basic ')) return false
  const given = Buffer.from(Buffer.from(authorization.slice(6).trim(), 'base64').toString('utf8'))
  const wanted = Buffer.from(expected)
  return given.length === wanted.length && timingSafeEqual(given, wanted)
}

export const DEVELOPMENT_AUTH_CHALLENGE = 'Basic realm="Lista Navidena (development)", charset="UTF-8"'

export function createDevelopmentServerPlugin(): Plugin {
  return {
    name: 'lista-development-server-headers',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!isDevelopmentAuthorized(request.headers.authorization)) {
          response.statusCode = 401
          response.setHeader('WWW-Authenticate', DEVELOPMENT_AUTH_CHALLENGE)
          response.end('Authentication required')
          return
        }
        const setHeader = response.setHeader.bind(response)
        response.setHeader = ((name: string, value: number | string | readonly string[]) => {
          const lower = name.toLowerCase()
          if (lower === 'cache-control') return setHeader(name, 'no-store')
          if (lower === 'vary') return setHeader(name, String(value).toLowerCase().includes('accept') ? value : `${String(value)}, Accept`)
          return setHeader(name, value)
        }) as typeof response.setHeader
        setHeader('Cache-Control', 'no-store')
        setHeader('Vary', 'Accept')
        setHeader('CDN-Cache-Control', 'no-store')
        next()
      })
    },
  }
}
