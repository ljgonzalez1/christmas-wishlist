import { describe, expect, it } from 'vitest'
import { fillUserPrefix, findTemplateProblem, matchUserPrefix } from '../../shared/network/paths'
import { buildAutomaticCorsOrigins, matchCorsOrigin } from '../../shared/network/cors'
import { buildDefaultSenderFor, findSharedParentDomain, isHostInOrigins, normalizeOriginEntry } from '../../shared/network/origins'
import { classifyRequest } from '../../shared/network/surfaces'
import { findNetworkProblems } from '../../shared/network/network-problems'
import { computeChristmasCountdown, findLastCelebrationEnd } from '../../shared/i18n/countdown'
import { keyRotationSchema, storageConnectionSchema } from '../../shared/validation/infrastructure'
import { isRotatableKey } from '../../shared/contracts/infrastructure'
import { EMPTY_PAYLOAD_HASH, signS3Request } from '../../server/core/storage/s3-signing'
import { buildSuggestedNetwork, getSetupModeNetwork } from '../../server/modules/infrastructure/network-defaults'
import { listApiBases } from '../../app/utils/api-bases'
import { choosePhotoResourcePolicy, extendContentSecurityPolicy } from '../../server/core/http/content-security'
import { decideOwnPath } from '../../app/utils/own-paths'
import { findSetupStepOfField, listSetupSteps } from '../../app/utils/setup-steps'

/** The pages on app.bonito.com, the API there at /v17 and on a host of its own, the files on another domain */
const NETWORK = {
  ...buildSuggestedNetwork('https://app.bonito.com'),
  frontendOrigins: ['https://app.bonito.com'],
  apiEntries: ['/v17', 'https://api.bonito.com', 'http://app:3000/v17'],
  cdnEntries: ['https://cdn.dominio1.com'],
}
const BUCKETS = { assets: 'assets', profiles: 'profiles', gifts: 'gifts', app: 'app' }
const BUILD_SEGMENTS = ['_api', '_cdn', '_nuxt', 'admin', 'auth', 'me', 'members', 'settings', 'setup']

describe('S3 signature (AWS SigV4)', () => {
  it('matches the GET example of the AWS documentation', () => {
    const headers = signS3Request({
      method: 'GET', url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'), headers: { range: 'bytes=0-9' },
      payloadHash: EMPTY_PAYLOAD_HASH, accessKey: 'AKIAIOSFODNN7EXAMPLE', secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      region: 'us-east-1', now: new Date('2013-05-24T00:00:00Z'),
    })
    expect(headers.authorization).toBe('AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, '
      + 'SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41')
  })
})

describe('addresses, paths and CORS', () => {
  it('normalises typed addresses and matches hosts, wildcards and "*"', () => {
    expect(normalizeOriginEntry('App.Bonito.com/')).toBe('https://app.bonito.com')
    expect(normalizeOriginEntry('http://192.168.1.50:8080')).toBe('http://192.168.1.50:8080')
    expect(isHostInOrigins('x.example.org', ['https://*.example.org'])).toBe(true)
    expect(isHostInOrigins('anything:3000', ['*'])).toBe(true)
    expect(isHostInOrigins('other.com', ['https://app.bonito.com'])).toBe(false)
  })

  it('maps the public entries to the internal /_api/v1 and /_cdn/<bucket role> per host', () => {
    expect(classifyRequest(NETWORK, BUCKETS, 'api.bonito.com', '/health')).toEqual({ surface: 'api', internalPath: '/_api/v1/health', isInternal: false })
    expect(classifyRequest(NETWORK, BUCKETS, 'app.bonito.com', '/v17/gifts')).toEqual({ surface: 'api', internalPath: '/_api/v1/gifts', isInternal: false })
    expect(classifyRequest(NETWORK, BUCKETS, 'cdn.dominio1.com', '/gifts/abc/photo.webp')).toEqual({ surface: 'cdn', internalPath: '/_cdn/gifts/abc/photo.webp', isInternal: false })
    expect(classifyRequest(NETWORK, BUCKETS, 'app.bonito.com', '/explore').surface).toBe('frontend')
    expect(classifyRequest(NETWORK, BUCKETS, 'app.bonito.com', '/api/v1/health').surface).toBe('frontend')
    expect(classifyRequest(NETWORK, BUCKETS, 'unknown.com', '/explore').surface).toBe(null)
    expect(classifyRequest(NETWORK, BUCKETS, 'app.bonito.com', '/_api/v1/health')).toEqual({ surface: 'api', internalPath: '/_api/v1/health', isInternal: true })
  })

  it('refuses the API or a bucket at "/" on a host that serves the pages', () => {
    const problems = findNetworkProblems({ ...NETWORK, apiEntries: ['https://app.bonito.com'] }, BUCKETS, BUILD_SEGMENTS)
    expect(problems.map(problem => problem.code)).toContain('rootOnPageHost')
    expect(findNetworkProblems(NETWORK, BUCKETS, BUILD_SEGMENTS)).toEqual([])
  })

  it('starts open to any address (first run) and accepts everything until narrowed', () => {
    const suggested = buildSuggestedNetwork('http://192.168.1.50')
    expect(suggested.frontendOrigins).toEqual(['http://192.168.1.50', '*'])
    expect(buildAutomaticCorsOrigins(suggested)).toEqual(['*'])
  })

  it('builds CORS from the addresses and Docker, and "*" opens it to anyone', () => {
    const automatic = buildAutomaticCorsOrigins(NETWORK)
    expect(automatic).toContain('https://app.bonito.com')
    expect(automatic).toContain('https://cdn.dominio1.com')
    expect(matchCorsOrigin('https://app.bonito.com', automatic)).toBe('https://app.bonito.com')
    expect(matchCorsOrigin('https://evil.example', automatic)).toBe(null)
    expect(buildAutomaticCorsOrigins(getSetupModeNetwork())).toEqual(['*'])
  })

  it('suggests the session domain shared by sibling names', () => {
    expect(findSharedParentDomain(['https://app.bonito.com', 'https://api.bonito.com', 'http://app:3000'])).toBe('.bonito.com')
    expect(findSharedParentDomain(['https://app.bonito.com', 'https://cdn.dominio1.com'])).toBe('')
  })

  it('fills and reads the members\' path template', () => {
    const values = { USERNAME: 'ana', UUID: '0b9f5a3e', PUBLIC_ID: 'k7p2q9', LANGUAGE: 'es' }
    expect(fillUserPrefix('/${UUID}/${USERNAME}/user/', values)).toBe('/0b9f5a3e/ana/user')
    expect(matchUserPrefix('/me/${USERNAME}/', '/me/ana/settings')).toEqual({ values: { USERNAME: 'ana' }, rest: '/settings' })
    expect(findTemplateProblem('/me/${NOPE}/')?.reason).toBe('unknownVariable')
    // The clashes with the site's own paths come from the build's list, never a fixed one
    const listTemplateCodes = (userPathTemplate: string) => findNetworkProblems({ ...NETWORK, userPathTemplate }, BUCKETS, BUILD_SEGMENTS).map(problem => problem.code)
    expect(listTemplateCodes('/auth/${USERNAME}/')).toContain('pathReserved')
    expect(listTemplateCodes('/v17/${USERNAME}/')).toContain('userPathTaken')
    expect(listTemplateCodes('/me/${USERNAME}/')).toEqual([])
  })
})

describe('own pages under the template', () => {
  const owner = { id: '0b9f5a3e', username: 'ana', publicId: 'k7p2q9abcdef', language: 'es' as const }
  const template = '/me/${USERNAME}/'

  it('sends plain addresses and other people\'s values to the owner\'s address', () => {
    expect(decideOwnPath({ path: '/reservations', ownPage: null, template, owner })).toEqual({ kind: 'redirect', path: '/me/ana/reservations' })
    expect(decideOwnPath({ path: '/members/k7p2q9abcdef', ownPage: null, template, owner })).toEqual({ kind: 'redirect', path: '/me/ana' })
    expect(decideOwnPath({ path: '/me/bob/settings', ownPage: 'settings', template, owner })).toEqual({ kind: 'redirect', path: '/me/ana/settings' })
    expect(decideOwnPath({ path: '/me/ana/settings', ownPage: 'settings', template, owner })).toEqual({ kind: 'keep', accessPath: '/settings' })
  })

  it('treats any other shape as missing and lets guests reach the sign-in', () => {
    expect(decideOwnPath({ path: '/nothing/here', ownPage: 'list', template, owner })).toEqual({ kind: 'missing' })
    expect(decideOwnPath({ path: '/me/ana', ownPage: 'list', template, owner: null })).toEqual({ kind: 'keep', accessPath: '/me' })
    expect(decideOwnPath({ path: '/reservations', ownPage: null, template: '/', owner })).toEqual({ kind: 'keep', accessPath: '/reservations' })
  })
})

describe('API fallback order', () => {
  it('keeps the written order, calls this host by path and skips what a browser cannot reach', () => {
    const page = { host: 'app.bonito.com', origin: 'https://app.bonito.com' }
    expect(listApiBases(NETWORK, page)).toEqual(['/v17', 'https://api.bonito.com'])
    expect(listApiBases({ apiEntries: ['https://api.bonito.com', '/v17'] }, page)).toEqual(['https://api.bonito.com', '/v17'])
  })
})

describe('Christmas countdown and the season', () => {
  const zone = 'America/Santiago'

  it('stays at zero celebrating for 24 hours, then counts to the next year', () => {
    const christmas = computeChristmasCountdown(Date.UTC(2026, 11, 24, 12), zone)
    expect(christmas.isCelebrating).toBe(false)
    const during = computeChristmasCountdown(christmas.targetMs + 3_600_000, zone)
    expect(during.isCelebrating).toBe(true)
    expect([during.days, during.hours, during.minutes, during.seconds]).toEqual([0, 0, 0, 0])
    const after = computeChristmasCountdown(christmas.targetMs + 25 * 3_600_000, zone)
    expect(after.isCelebrating).toBe(false)
    expect(after.year).toBe(christmas.year + 1)
  })

  it('knows when the last celebration ended (season rollover)', () => {
    const start = computeChristmasCountdown(Date.UTC(2026, 11, 1), zone).targetMs
    expect(findLastCelebrationEnd(start + 25 * 3_600_000, zone)).toEqual({ year: 2026, endsMs: start + 24 * 3_600_000 })
    expect(findLastCelebrationEnd(start + 3_600_000, zone).year).toBe(2025)
  })
})

describe('storage connection', () => {
  it('asks for what each driver needs', () => {
    const base = { driver: 's3', endpoint: 'https://s3.amazonaws.com', region: 'us-east-1', accessKey: 'AK', secretKey: 'SK', forcePathStyle: false, directory: '' }
    expect(storageConnectionSchema.safeParse(base).success).toBe(true)
    expect(storageConnectionSchema.safeParse({ ...base, driver: 's3', endpoint: 'not a url' }).success).toBe(false)
    expect(storageConnectionSchema.safeParse({ ...base, driver: 'local', directory: 'relative' }).success).toBe(false)
  })
})

describe('page policy from the network settings', () => {
  it('lets pages call every API address and show every photo address, never Docker\'s internal one', () => {
    const policy = 'default-src \'self\'; img-src \'self\' data: blob:; connect-src \'self\'; frame-src \'none\''
    const extended = extendContentSecurityPolicy(policy, { apiEntries: ['/v17', 'https://api.bonito.com/v17', 'http://app:3000/v17'], cdnEntries: ['https://cdn.dominio1.com', '/cdn'] })
    expect(extended).toBe('default-src \'self\'; img-src \'self\' data: blob: https://cdn.dominio1.com; connect-src \'self\' https://api.bonito.com https://cdn.dominio1.com; frame-src \'none\'')
    expect(extendContentSecurityPolicy(policy, getSetupModeNetwork())).toBe(policy)
    expect(choosePhotoResourcePolicy({ cdnEntries: ['/cdn'] })).toBe('same-site')
    expect(choosePhotoResourcePolicy({ cdnEntries: ['https://cdn.dominio1.com'] })).toBe('cross-origin')
  })
})

describe('replacing the site keys from the panel', () => {
  it('accepts an empty value (random) or a long one, never hidden characters, and always asks for the password', () => {
    const hidden = String.fromCharCode(0x200B)
    expect(keyRotationSchema.safeParse({ name: 'JWT_SECRET', value: '', currentPassword: 'x' }).success).toBe(true)
    expect(keyRotationSchema.safeParse({ name: 'SETTINGS_KEY', value: 'k'.repeat(40), currentPassword: 'x' }).success).toBe(true)
    expect(keyRotationSchema.safeParse({ name: 'SETTINGS_KEY', value: 'short', currentPassword: 'x' }).success).toBe(false)
    expect(keyRotationSchema.safeParse({ name: 'SETTINGS_KEY', value: `${'k'.repeat(40)}${hidden}`, currentPassword: 'x' }).success).toBe(false)
    expect(keyRotationSchema.safeParse({ name: 'PASSWORD_PEPPER', value: '', currentPassword: 'x' }).success).toBe(false)
    expect(keyRotationSchema.safeParse({ name: 'JWT_SECRET', value: '', currentPassword: '' }).success).toBe(false)
    expect(['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY'].filter(isRotatableKey)).toEqual(['JWT_SECRET', 'SETTINGS_KEY'])
  })
})

describe('setup steps', () => {
  it('asks for the region first, so the code and every later screen follow its language', () => {
    expect(listSetupSteps(false).slice(0, 3)).toEqual(['locale', 'code', 'language'])
    expect(listSetupSteps(false).at(-1)).toBe('review')
  })

  it('prefills a sender the mail step accepts, also when the site is reached by IP', () => {
    expect(buildDefaultSenderFor('regalos.example.com')).toBe('no-reply@regalos.example.com')
    expect(buildDefaultSenderFor('127.0.0.1')).toBe('no-reply@localhost.localdomain')
    expect(buildDefaultSenderFor('[::1]')).toBe('no-reply@localhost.localdomain')
    expect(buildDefaultSenderFor('localhost')).toBe('no-reply@localhost.localdomain')
  })

  it('skips the mail test without mail and sends a refused field back to its screen', () => {
    expect(listSetupSteps(true)).not.toContain('mailTest')
    expect(listSetupSteps(false)).toContain('mailTest')
    expect(findSetupStepOfField('network.corsOrigins.2')).toBe('cors')
    expect(findSetupStepOfField('administrator.password')).toBe('admin')
    expect(findSetupStepOfField('locale.structureLocale')).toBe('locale')
    expect(findSetupStepOfField('locale.timeZone')).toBe('language')
    expect(findSetupStepOfField('unknown')).toBeNull()
  })
})
