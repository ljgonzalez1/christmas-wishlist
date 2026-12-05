import { describe, expect, it } from 'vitest'
import { listApiBases } from '../../shared/network/api-bases'
import { canHostsOverlap, normalizeEndpointEntry, parseEndpointEntry } from '../../shared/network/endpoints'
import { buildFileUrl, listBucketPrefixes } from '../../shared/network/file-urls'
import { describeNetworkProblems, findNetworkProblems } from '../../shared/network/network-problems'
import { normalizeHostEntry, normalizeOriginEntry } from '../../shared/network/origins'
import { listConfiguredSegments } from '../../shared/network/path-claims'
import { classifyRequest } from '../../shared/network/surfaces'
import { isReservedUsername } from '../../shared/text/username'
import { networkSettingsSchema } from '../../shared/validation/infrastructure'
import { buildSuggestedNetwork } from '../../server/modules/infrastructure/network-defaults'
import { listWatchedRoutes } from '../../server/modules/sentinel/sentinel-routes'

/** v17's family deployment (deleteme.deploy.md): three domains and the LAN for the pages, the API in order, one file host */
const SITE_HOSTS = ['https://regalos.familita.cl:443', 'https://navidad.familita.cl:443', 'https://deseos.familita.cl:443', 'http://10.0.18.0/24:80']
const NETWORK = {
  ...buildSuggestedNetwork('https://regalos.familita.cl'),
  frontendOrigins: SITE_HOSTS.map(entry => normalizeOriginEntry(entry) ?? entry),
  apiEntries: ['http://app:3000/v17', 'https://api.navidad.familita.cl:443/v17'].map(entry => normalizeEndpointEntry(entry) ?? entry),
  cdnEntries: ['http://cdn.navidad.familita:443'],
}
const BUCKETS = { assets: 'assets', profiles: 'profiles', gifts: 'gifts', app: 'app' }
/** What the build lists (nuxt.config → listBuildSegments): never fixed in the checks themselves */
const BUILD_SEGMENTS = ['_api', '_cdn', '_nuxt', 'about', 'admin', 'auth', 'explore', 'finances', 'mail', 'me', 'members', 'r', 'reservations', 'settings', 'setup', 'split']

describe('v17: the family network', () => {
  it('is written once each (default ports dropped) and passes every check', () => {
    expect(NETWORK.frontendOrigins).toEqual(['https://regalos.familita.cl', 'https://navidad.familita.cl', 'https://deseos.familita.cl', 'http://10.0.18.0/24'])
    expect(NETWORK.apiEntries).toEqual(['http://app:3000/v17', 'https://api.navidad.familita.cl/v17'])
    const parsed = networkSettingsSchema.safeParse(NETWORK)
    expect(parsed.success ? 'ok' : JSON.stringify(parsed.error.issues.slice(0, 3))).toBe('ok')
    expect(findNetworkProblems(NETWORK, BUCKETS, BUILD_SEGMENTS)).toEqual([])
  })

  it('routes the API by host and path, the buckets at the root of the file host, the pages everywhere else', () => {
    expect(classifyRequest(NETWORK, BUCKETS, 'api.navidad.familita.cl', '/v17/health')).toMatchObject({ surface: 'api', internalPath: '/_api/v1/health' })
    expect(classifyRequest(NETWORK, BUCKETS, 'app:3000', '/v17/health/live')).toMatchObject({ surface: 'api', internalPath: '/_api/v1/health/live' })
    expect(classifyRequest(NETWORK, BUCKETS, 'cdn.navidad.familita:443', '/gifts/owner/x.webp')).toMatchObject({ surface: 'cdn', internalPath: '/_cdn/gifts/owner/x.webp' })
    expect(classifyRequest(NETWORK, BUCKETS, 'cdn.navidad.familita:443', '/assets/icon-192.png')).toMatchObject({ internalPath: '/_cdn/assets/icon-192.png' })
    expect(classifyRequest(NETWORK, BUCKETS, '10.0.18.7', '/explore').surface).toBe('frontend')
    expect(classifyRequest(NETWORK, BUCKETS, 'regalos.familita.cl', '/v17/health').surface).toBe('frontend')
    expect(classifyRequest(NETWORK, BUCKETS, '10.0.19.7', '/explore').surface).toBeNull()
  })

  it('tries the API in its order, never Docker\'s name from a browser', () => {
    expect(listApiBases(NETWORK, { host: 'regalos.familita.cl', origin: 'https://regalos.familita.cl' })).toEqual(['https://api.navidad.familita.cl/v17'])
    // From the LAN (another site) the public API is the only one left
    expect(listApiBases(NETWORK, { host: '10.0.18.7', origin: 'http://10.0.18.7' })).toEqual(['https://api.navidad.familita.cl/v17'])
    // A path alone on this site's host is preferred to another site's host when both exist
    expect(listApiBases({ apiEntries: [...NETWORK.apiEntries, '/v17'] }, { host: '10.0.18.7', origin: 'http://10.0.18.7' })).toEqual(['/v17'])
  })

  it('the watchdog probes Docker\'s address and every concrete API entry at its own liveness path', () => {
    const routes = listWatchedRoutes(NETWORK, 'http://app:3000')
    expect(routes.api.map(route => route.probeUrl.href)).toEqual([
      'http://app:3000/_api/v1/health/live', 'http://app:3000/v17/health/live', 'https://api.navidad.familita.cl/v17/health/live',
    ])
    expect(routes.api[0]?.isInternal).toBe(true)
  })
})

describe('v17: nothing answers twice at one address', () => {
  const check = (changes: Partial<typeof NETWORK>, buckets = BUCKETS) => findNetworkProblems({ ...NETWORK, ...changes }, buckets, BUILD_SEGMENTS).map(problem => problem.code)

  it('refuses the same entry twice, written differently', () => {
    expect(check({ apiEntries: ['https://api.navidad.familita.cl/v17', 'https://api.navidad.familita.cl:443/v17'] })).toContain('duplicateEntry')
  })

  it('refuses a path of the API that is also a bucket path on a host they share', () => {
    // The request's own example: the API and the files' prepath both at /cosas_usuarios, or a bucket called like it
    expect(check({ apiEntries: ['/cosas_usuarios'], cdnEntries: ['/cosas_usuarios'] })).toContain('pathOverlap')
    expect(check({ apiEntries: ['/cosas-usuarios'], cdnEntries: ['/'] }, { ...BUCKETS, gifts: 'cosas-usuarios' })).toContain('pathOverlap')
    expect(check({ apiEntries: ['/v17'], cdnEntries: ['/cdn'] })).toEqual([])
    expect(check({ apiEntries: ['/cdn/gifts'], cdnEntries: ['/cdn'] })).toContain('pathOverlap')
    expect(check({ apiEntries: ['/files'], cdnEntries: ['/'] }, { ...BUCKETS, app: 'files' })).toContain('pathOverlap')
  })

  it('refuses a path the site itself uses, from the build\'s own list', () => {
    expect(check({ apiEntries: ['/auth'] })).toContain('pathReserved')
    expect(check({ cdnEntries: ['/'] }, { ...BUCKETS, profiles: 'members' })).toContain('pathReserved')
    expect(check({ apiEntries: ['https://regalos.familita.cl'] })).toContain('rootOnPageHost')
  })

  it('refuses buckets that are not distinct names', () => {
    expect(check({}, { ...BUCKETS, gifts: 'assets' })).toContain('bucketRepeated')
    expect(check({}, { ...BUCKETS, app: '-x' })).toContain('bucketInvalid')
  })

  it('needs an API entry a browser can call and a file entry a page can load from', () => {
    expect(check({ apiEntries: ['http://app:3000/v17'] })).toContain('noBrowserApi')
    expect(check({ cdnEntries: ['https://*.familita.cl'] })).toContain('noUsableFiles')
  })

  it('reports each problem on its field, as a deferred message with the details', () => {
    const errors = describeNetworkProblems(findNetworkProblems({ ...NETWORK, apiEntries: ['/auth'] }, BUCKETS, BUILD_SEGMENTS))
    expect(errors['network.apiEntries']).toMatch(/^validation\.network\.pathReserved::/)
  })

  it('treats ranges, wildcards and ports as hosts that may be the same', () => {
    expect(canHostsOverlap('http://10.0.18.0/24', 'http://10.0.18.9')).toBe(true)
    expect(canHostsOverlap('https://*.familita.cl', 'https://api.familita.cl')).toBe(true)
    expect(canHostsOverlap('http://cdn.x:443', 'http://cdn.x:80')).toBe(false)
  })
})

describe('v17: members never take a path', () => {
  it('reserves the build\'s segments and the first segments of the API and the buckets on the page hosts', () => {
    const configured = listConfiguredSegments({ ...NETWORK, apiEntries: ['/v17', ...NETWORK.apiEntries], cdnEntries: ['/descargables'] }, BUCKETS)
    expect(configured.sort()).toEqual(['descargables', 'v17'])
    const reserved = [...BUILD_SEGMENTS, ...configured]
    expect(isReservedUsername('auth', reserved)).toBe(true)
    expect(isReservedUsername('descargables', reserved)).toBe(true)
    expect(isReservedUsername('admin', [])).toBe(true)
    expect(isReservedUsername('fran2026', reserved)).toBe(false)
  })

  it('lets the members\' page template use the own list\'s page but nothing else of the site', () => {
    const listTemplateCodes = (userPathTemplate: string) => findNetworkProblems({ ...NETWORK, userPathTemplate }, BUCKETS, BUILD_SEGMENTS).map(problem => problem.code)
    expect(listTemplateCodes('/me/${USERNAME}/')).toEqual([])
    expect(listTemplateCodes('/settings/${USERNAME}/')).toContain('pathReserved')
  })

  it('pages accept hosts only (the pages always live at "/")', () => {
    expect(normalizeHostEntry('https://regalos.familita.cl/regalos')).toBeNull()
    expect(normalizeHostEntry('regalos.familita.cl')).toBe('https://regalos.familita.cl')
    expect(normalizeHostEntry('*')).toBe('*')
  })
})

describe('v17: file addresses', () => {
  const context = { cdnEntries: ['/descargables', 'https://cdn1.example.com', 'https://cdn2.example.com'], buckets: BUCKETS, pageOrigin: 'https://regalos.familita.cl', siteOrigin: 'https://regalos.familita.cl' }

  it('puts every file at <entry>/<bucket>/<key>, the same entry for the same file', () => {
    const url = buildFileUrl('gifts', 'owner/photo.webp', context)
    expect(url).toMatch(/^(?:\/descargables|https:\/\/cdn[12]\.example\.com)\/gifts\/owner\/photo\.webp$/)
    expect(buildFileUrl('gifts', 'owner/photo.webp', context)).toBe(url)
    const chosen = new Set(Array.from({ length: 40 }, (_unused, index) => buildFileUrl('gifts', `owner/p${index}.webp`, context).split('/gifts/')[0]))
    expect(chosen.size).toBeGreaterThan(1)
  })

  it('writes the address out in full where there is no page, and never sends an https page to http', () => {
    expect(buildFileUrl('assets', 'og-es.jpg', { ...context, cdnEntries: ['/descargables'], pageOrigin: null })).toBe('https://regalos.familita.cl/descargables/assets/og-es.jpg')
    expect(buildFileUrl('assets', 'a.png', { ...context, cdnEntries: ['http://cdn.x', 'https://cdn.y'] })).toBe('https://cdn.y/assets/a.png')
    expect(listBucketPrefixes('assets', { ...context, cdnEntries: ['/'] })).toEqual(['/assets/'])
  })

  it('parses entries with or without a host', () => {
    expect(parseEndpointEntry('/V17/')).toMatchObject({ origin: null, path: '/v17' })
    expect(parseEndpointEntry('https://api.x:443/v17')).toMatchObject({ origin: 'https://api.x', path: '/v17' })
    expect(normalizeEndpointEntry('*')).toBeNull()
  })
})
