import type { ModuleOptions } from 'nuxt-security'

/**
 * nuxt-security: headers, the base Content-Security-Policy (the network settings add the API's and the files'
 * hosts per request, server/core/http/content-security) and the request limits. Rate limiting, CORS and
 * sanitisation are the app's own.
 */
export function buildSecurityOptions(isDev: boolean): Partial<ModuleOptions> {
  return {
    strict: false,
    nonce: true,
    sri: true,
    // The module would set Vite's esbuild.drop, which Vite 8 ignores ("Both esbuild and oxc options were set"):
    // console.* is dropped by the Oxc minifier instead (nuxt.config: build.rolldownOptions.output.minify)
    removeLoggers: false,
    hidePoweredBy: true,
    headers: {
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: 'same-origin',
      crossOriginResourcePolicy: 'same-origin',
      referrerPolicy: 'strict-origin-when-cross-origin',
      strictTransportSecurity: { maxAge: 15552000, includeSubdomains: false },
      xFrameOptions: 'SAMEORIGIN',
      permissionsPolicy: {
        'camera': ['self'],
        'microphone': [],
        'geolocation': [],
        'display-capture': [],
        'fullscreen': ['self'],
        'payment': [],
        'usb': [],
      },
      contentSecurityPolicy: {
        'default-src': ['\'self\''],
        'base-uri': ['\'none\''],
        'object-src': ['\'none\''],
        'frame-ancestors': ['\'self\''],
        'form-action': ['\'self\''],
        'script-src': ['\'self\'', '\'strict-dynamic\'', '\'nonce-{{nonce}}\''],
        'script-src-attr': ['\'none\''],
        'style-src': ['\'self\'', '\'unsafe-inline\''],
        'img-src': ['\'self\'', 'data:', 'blob:'],
        'media-src': ['\'self\'', 'blob:'],
        'font-src': ['\'self\''],
        'connect-src': ['\'self\''],
        'worker-src': ['\'self\'', 'blob:'],
        'manifest-src': ['\'self\''],
        // Nuxt DevTools (development only) shows its panel in a frame of the site itself
        'frame-src': isDev ? ['\'self\''] : ['\'none\''],
        // May be served over plain HTTP (intranet) or behind a TLS proxy: do not force https on sub-resources
        'upgrade-insecure-requests': false,
      },
    },
    requestSizeLimiter: {
      maxRequestSizeInBytes: 200_000,
      maxUploadFileRequestInBytes: 8_500_000,
      throwError: true,
    },
    // Own rate limiting with the real client IP (server/utils/rate-limit.ts); the module's would trust X-Forwarded-For
    rateLimiter: false,
    // Own 4-layer sanitisation; the module's XSS validator rejects legitimate text
    xssValidator: false,
    // Own CORS (server/middleware/01.cors.ts) from the network settings chosen in the setup
    corsHandler: false,
    allowedMethodsRestricter: {
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    },
  }
}
