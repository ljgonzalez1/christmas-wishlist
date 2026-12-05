import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { listBuildSegments } from './server/build/build-segments'
import { buildSecurityOptions } from './server/build/security-options'
import { computeSourceHash } from './server/build/source-hash'
import { createDevelopmentServerPlugin } from './server/build/development-server'
import { APP_VERSION } from './shared/constants/app'
import { INTERNAL_API_PREFIX } from './shared/network/internal-paths'

const isDev = process.env.NODE_ENV === 'development'

const CODE_HASH = isDev ? 'development' : computeSourceHash(process.cwd())

/**
 * Universal rendering (SSR + SPA navigation): EVERY page is rendered on the server (session, language, theme,
 * time zone and display preferences are resolved from cookies/headers, so the server HTML matches the client) and
 * navigation then continues as an SPA. Only islands that need device APIs (camera, cropper, PWA
 * install) run in the browser alone, wrapped in <ClientOnly>. The splash screen lives outside the Vue app.
 */
export default defineNuxtConfig({

  // Same code → same build id (and the deployment ID changes whenever the code does)
  buildId: CODE_HASH === 'development' ? undefined : CODE_HASH.slice(0, 16),
  modules: [
    '@nuxt/eslint',
    '@nuxtjs/color-mode',
    '@vueuse/nuxt',
    'nuxt-security',
  ],
  ssr: true,
  // Components in sub-folders without prefix (components/icons/FlagEs.vue → <FlagEs>)
  components: [{ path: '~/components', pathPrefix: false }],
  // Nuxt DevTools only while developing (ENVIRONMENT other than production): never in a production build
  devtools: { enabled: isDev },

  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      charset: 'utf-8',
      // Same text as plugins/05.viewport.client.ts (which adds maximum-scale=1 on Apple touch devices)
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      meta: [
        { name: 'color-scheme', content: 'light dark' },
        // iOS / iPadOS (full-screen PWA with the status bar over the background)
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'format-detection', content: 'telephone=no' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image:type', content: 'image/jpeg' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      // Root aliases served by the app on every page host; the other icons and the font preload are added by
      // app.vue (they live in the assets bucket and in the build)
      link: [
        // 16.11.0: keyed, so app.vue swaps them for the admin's icons (with a gear) while the admin is signed in
        { key: 'favicon-ico', rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { key: 'favicon-svg', rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { key: 'favicon-png', rel: 'icon', href: '/favicon.png', type: 'image/png', sizes: '96x96' },
        { key: 'apple-touch-180', rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
        { key: 'manifest', rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'author', href: '/humans.txt' },
      ],
    },
  },

  css: ['~/assets/css/main.css'],

  colorMode: {
    preference: 'system',
    fallback: 'light',
    classSuffix: '',
    storage: 'cookie',
    storageKey: 'ln-color-mode',
    cookieAttrs: { 'max-age': 60 * 60 * 24 * 365, 'path': '/', 'samesite': 'lax' },
  },

  runtimeConfig: {
    public: {
      appVersion: APP_VERSION,
      codeHash: CODE_HASH,
      /** The paths the build serves on every page host (see listBuildSegments) */
      buildSegments: listBuildSegments(fileURLToPath(new URL('.', import.meta.url))),
    },
  },
  // Server code imports its own layers explicitly: #server/core/…, #server/modules/…
  alias: { '#server': fileURLToPath(new URL('./server', import.meta.url)) },

  routeRules: {
    [`${INTERNAL_API_PREFIX}/**`]: { headers: { 'cache-control': 'no-store', 'cross-origin-resource-policy': 'cross-origin' } },
    '/auth': { headers: { 'cache-control': 'no-store' } },
    '/auth/**': { headers: { 'cache-control': 'no-store' } },
    '/admin/**': { headers: { 'cache-control': 'no-store' } },
    // Built files have hashed names: cached for a year. Never while developing: there the same address answers a
    // stylesheet to a <link> and a module to an import, and a year-long copy of one breaks the other
    ...(isDev ? {} : { '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } } }),
    // Password workers (5.1): a module worker gets the CSP of its own script response. A worker needs no nonce:
    // only same-origin scripts (its engine chunks) and the API's fetches (dictionary, Pwned Passwords proxy).
    '/_nuxt/pw/**': {
      headers: {
        'cache-control': 'public, max-age=31536000, immutable',
        // connect-src: the API may live on another host (its entries); the worker only calls the API
        'content-security-policy': 'default-src \'none\'; script-src \'self\'; connect-src \'self\' https: http:',
      },
      security: { headers: { contentSecurityPolicy: false } },
    },
  },
  sourcemap: { server: false, client: false },

  experimental: {
    // The payload travels inside the HTML: one round trip and the client hydrates with exactly the same data
    payloadExtraction: false,
    // Server rendering keeps the Nuxt context across every await (AsyncLocalStorage): a composable reached after
    // an await (a data loader, a nested helper) no longer fails with NUXT_E1001
    asyncContext: true,
  },
  compatibilityDate: '2026-11-01',

  nitro: {
    preset: 'node-server',
    // The server runs on Node 22: modern syntax (BigInt, class fields…) is never lowered
    esbuild: { options: { target: 'node22' } },
    // server/api answers at the internal /_api (never public: see shared/network/internal-paths)
    apiBaseURL: INTERNAL_API_PREFIX,
    compressPublicAssets: { gzip: true, brotli: true },
    minify: true,
    experimental: {
      openAPI: false,
      // tr() and fail() translate with the request locale without passing the event around
      asyncContext: true,
    },
  },

  vite: {
    // Keep Nuxt's context runtime bundled consistently in SSR (Vite 8 / Rolldown).
    ssr: { noExternal: ['unctx'] },
    plugins: [tailwindcss(), ...(isDev ? [createDevelopmentServerPlugin()] : [])],
    // Details of any hydration mismatch also in production (caught by the E2E tests)
    define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' },
    build: {
      sourcemap: false,
      cssCodeSplit: true,
      // console.* and debugger statements are removed from the production bundles (Vite 8 minifies with Oxc)
      rolldownOptions: { output: { minify: { compress: { dropConsole: true, dropDebugger: true } } } },
    },
    // Pre-bundled when the dev server starts (otherwise found on the first page and the page reloads)
    optimizeDeps: {
      include: ['zod', '@fortawesome/free-solid-svg-icons', '@fortawesome/free-regular-svg-icons'],
    },
    server: {
      // The site answers on every host while developing, like in production (the app checks hosts itself)
      allowedHosts: true,
      // Behind an HTTPS reverse proxy the browser reaches the hot reload through the proxy's own port
      hmr: process.env.DEV_HMR_CLIENT_PORT ? { clientPort: Number(process.env.DEV_HMR_CLIENT_PORT) } : undefined,
    },
    // Password workers (5.1): ES modules (code-split, so each worker downloads only its own engine) emitted under
    // /_nuxt/pw/, a sub-folder the service worker does NOT precache — the heavy heuristics and dictionaries only
    // reach the pages where a new password is chosen.
    worker: {
      format: 'es',
      rollupOptions: {
        output: {
          entryFileNames: '_nuxt/pw/[name].[hash].js',
          chunkFileNames: '_nuxt/pw/[hash].js',
          assetFileNames: '_nuxt/pw/[hash][extname]',
        },
      },
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },
  telemetry: false,

  eslint: {
    config: { stylistic: true },
  },

  security: buildSecurityOptions(isDev),
})
