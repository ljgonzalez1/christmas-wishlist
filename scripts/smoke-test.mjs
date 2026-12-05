#!/usr/bin/env node
// Smoke tests: a running site answers its basic routes with the right status, type and security headers. No
// dependencies, nothing is written. Works before the setup (it then checks the setup gate) and after it.
//   node scripts/smoke-test.mjs                         # http://127.0.0.1
//   TEST_BASE_URL=https://regalos.example.com yarn test:smoke
//   SMOKE_INSTALLED=1 …                                  # also require an installed site
//   TEST_API_BASE=https://api.example.com/v17 …          # where the API answers (default: /api on the site, .env's default)
const BASE_URL = (process.env.TEST_BASE_URL ?? 'http://127.0.0.1').replace(/\/+$/, '')
const API_BASE = (process.env.TEST_API_BASE ?? '/api').replace(/\/+$/, '')
const MUST_BE_INSTALLED = process.env.SMOKE_INSTALLED === '1'
const TIMEOUT_MS = 15_000
const results = []

/** "/api/v1/x" is the API's "/x" wherever it answers (TEST_API_BASE); every other path is the site's. */
function resolveUrl(path) {
  if (!path.startsWith('/api/v1')) return `${BASE_URL}${path}`
  const rest = path.slice('/api/v1'.length)
  return API_BASE.startsWith('/') ? `${BASE_URL}${API_BASE}${rest}` : `${API_BASE}${rest}`
}

async function request(path, options = {}) {
  const response = await fetch(resolveUrl(path), { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), ...options })
  const text = await response.text()
  return { status: response.status, headers: response.headers, text }
}

async function check(name, run) {
  try {
    await run()
    results.push({ name, failure: null })
  }
  catch (error) {
    results.push({ name, failure: error instanceof Error ? error.message : String(error) })
  }
}

function expectThat(condition, message) {
  if (!condition) throw new Error(message)
}

function expectHeader(response, name, pattern) {
  const value = response.headers.get(name) ?? ''
  expectThat(pattern.test(value), `${name}: "${value}" does not match ${pattern}`)
}

const health = await request('/api/v1/health').catch(error => ({ status: 0, headers: new Headers(), text: String(error) }))
const isSetupPending = health.text.includes('"setup":true')
const publicSettings = await request('/api/v1/settings').then(answer => JSON.parse(answer.text)).catch(() => null)

/** A stored file's address as the site publishes it: the first file entry, then <bucket>/<key>. */
function buildFileUrl(role, key) {
  const network = publicSettings?.network
  const bucket = network?.buckets?.[role] ?? role
  const entry = (network?.cdnEntries?.[0] ?? '/').replace(/\/+$/, '')
  return entry.startsWith('http') ? `${entry}/${bucket}/${key}` : `${BASE_URL}${entry}/${bucket}/${key}`
}

async function requestFile(role, key, options = {}) {
  const response = await fetch(buildFileUrl(role, key), { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), ...options })
  return { status: response.status, headers: response.headers, text: await response.text() }
}

await check('health answers JSON without a session', async () => {
  expectThat(health.status === 200, `status ${health.status}: ${health.text.slice(0, 120)}`)
  expectThat(JSON.parse(health.text).ok === true, 'ok is not true')
})

await check(MUST_BE_INSTALLED ? 'the site is installed' : 'the setup state is reported', async () => {
  const state = await request('/api/v1/setup/state')
  expectThat(state.status === 200, `status ${state.status}`)
  const isPending = JSON.parse(state.text).isPending === true
  expectThat(!MUST_BE_INSTALLED || !isPending, 'the setup is still pending')
})

await check('public settings are JSON and private (no-store)', async () => {
  const settings = await request('/api/v1/settings')
  expectThat(settings.status === 200, `status ${settings.status}`)
  expectThat(typeof JSON.parse(settings.text).setupPending === 'boolean', 'setupPending missing')
  expectHeader(settings, 'cache-control', /no-store|no-cache|private/)
})

await check('the home page renders on the server with the security headers', async () => {
  const home = await request(isSetupPending ? '/setup' : '/')
  expectThat(home.status === 200, `status ${home.status}`)
  expectThat(home.text.includes('id="__nuxt"'), 'no Nuxt root in the HTML')
  expectThat(/<meta\b[^>]*property="og:url"[^>]*content="[^"]*"/.test(home.text), 'Open Graph URL missing from the server-rendered head')
  expectHeader(home, 'content-security-policy', /^(?=.*default-src 'self')(?=.*frame-ancestors 'self')/)
  expectHeader(home, 'x-content-type-options', /nosniff/)
  expectHeader(home, 'referrer-policy', /strict-origin/)
})

await check('pages lead to the setup while it is pending', async () => {
  if (!isSetupPending) return
  const page = await request('/explore')
  expectThat([302, 307].includes(page.status), `status ${page.status}`)
  expectThat(new URL(page.headers.get('location') ?? '', BASE_URL).pathname === '/setup', 'private page did not redirect to /setup')
})

await check('the session API stays closed until setup is complete', async () => {
  if (!isSetupPending) return
  const session = await request('/api/v1/auth/session')
  expectThat(session.status === 503, `status ${session.status}`)
  expectThat(JSON.parse(session.text).data?.code === 'errors.setupPending', 'setup response code missing')
  expectHeader(session, 'retry-after', /^\d+$/)
})

await check('the default pictures and the icon are served as images', async () => {
  for (const name of ['avatar-default.svg', 'gift-default.svg', 'favicon.svg']) {
    const asset = await requestFile('assets', name)
    expectThat(asset.status === 200, `${name}: status ${asset.status}`)
    expectHeader(asset, 'content-type', /image\/svg\+xml/)
    expectHeader(asset, 'content-security-policy', /sandbox/)
  }
})

await check('crawler files and the service worker answer', async () => {
  for (const path of ['/robots.txt', '/manifest.webmanifest', '/sw.js']) {
    const file = await request(path)
    expectThat(file.status === 200, `${path}: status ${file.status}`)
  }
})

await check('private things need a session or a signature', async () => {
  // Before the setup only the assets bucket exists: the others' paths are pages (which lead to the setup)
  const noBucketYet = isSetupPending ? [302, 307] : []
  const photo = await requestFile('gifts', 'abcdefabcdef/aaaaaaaaaaaaaaaaaaaa.webp')
  expectThat([401, 404, 503, ...noBucketYet].includes(photo.status), `photo: status ${photo.status}`)
  const me = await request('/api/v1/auth/session')
  expectThat([200, 401, 503].includes(me.status), `session: status ${me.status}`)
  // A copy of the log only answers at the random uuid the admin was given (never a redirect)
  const logCopy = await requestFile('app', '_logs/00000000-0000-4000-8000-000000000000.log')
  expectThat([404, 503, ...noBucketYet].includes(logCopy.status), `log copy: status ${logCopy.status}`)
  const favicon = await request('/favicon.ico', { method: 'HEAD' })
  expectThat(favicon.status === 200, `HEAD favicon: status ${favicon.status}`)
})

await check('the internal paths are not an address of the site', async () => {
  for (const path of ['/_api/v1/settings', '/_api/v1/health', '/_cdn/assets/favicon.svg']) {
    const answer = await request(path)
    expectThat(answer.status === 404, `${path}: status ${answer.status}`)
  }
})

await check('writes without the anti-CSRF marker are refused', async () => {
  const login = await request('/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"login":"x","password":"y"}' })
  expectThat([400, 403, 503].includes(login.status), `status ${login.status}`)
})

await check('oversized or deeply nested bodies are refused', async () => {
  let nested = '"x"'
  for (let level = 0; level < 40; level++) nested = `{"a":${nested}}`
  const response = await request('/api/v1/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-requested-with': 'lista-navidena' }, body: `{"login":${nested},"password":"y"}`,
  })
  expectThat([400, 413, 422, 503].includes(response.status), `status ${response.status}`)
})

for (const { name, failure } of results) console.log(`${failure ? '✗' : '✓'} ${name}${failure ? ` — ${failure}` : ''}`)
const failed = results.filter(result => result.failure).length
console.log(failed ? `${failed} of ${results.length} smoke checks failed (${BASE_URL})` : `all ${results.length} smoke checks passed (${BASE_URL})`)
process.exit(failed ? 1 : 0)
