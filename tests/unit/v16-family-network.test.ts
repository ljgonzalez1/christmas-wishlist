import { describe, expect, it } from 'vitest'
import { convertLegacyNetwork } from '../../shared/network/legacy-network'
import { findNetworkProblems } from '../../shared/network/network-problems'
import { networkSettingsSchema } from '../../shared/validation/infrastructure'

/**
 * The network settings the 16 guide (deleteme.md of 16) had the family install: many page hosts, the API at the
 * root of api.* and :81 and at "<path>/v1" on the page hosts, the photos on cdn.* / s3.* / :82 and three paths.
 * The upgrade must keep every one of them valid, or the site would fall back to the open defaults.
 */
const PAGE_HOSTS = [
  'https://regalos.familita.cl', 'https://regalo.familita.cl', 'https://navidad.familita.cl', 'https://christmas.familita.cl',
  'https://app.regalos.familita.cl', 'https://app.navidad.familita.cl', 'http://10.0.18.0/24:80', 'http://app:3000', 'http://172.16.0.0/12',
]
const MAIN = ['https://regalos.familita.cl', 'https://regalo.familita.cl', 'https://navidad.familita.cl', 'https://christmas.familita.cl']
const API_HOSTS = [
  ...MAIN, ...MAIN.map(origin => origin.replace('https://', 'https://api.')),
  'http://10.0.18.0/24:80', 'http://10.0.18.0/24:81', 'http://app:3000', 'http://172.16.0.0/12',
]
const CDN_HOSTS = [
  ...MAIN, ...MAIN.flatMap(origin => [`${origin}/s3`, `${origin}/files`]),
  ...MAIN.map(origin => origin.replace('https://', 'https://cdn.')), ...MAIN.map(origin => origin.replace('https://', 'https://s3.')),
  'http://10.0.18.0/24:80', 'http://10.0.18.0/24:82', 'http://app:3000', 'http://172.16.0.0/12',
]
const BUCKETS = { assets: 'assets', profiles: 'profiles', gifts: 'gifts', app: 'app' }
const BUILD_SEGMENTS = ['_api', '_cdn', '_nuxt', 'admin', 'auth', 'me', 'site']

function buildLegacy(apiPath: string) {
  return {
    frontendOrigins: PAGE_HOSTS, apiOrigins: API_HOSTS, apiPath, cdnOrigins: CDN_HOSTS, cdnPath: '/cdn',
    corsMode: 'auto', corsOrigins: [], trustedProxies: { frontend: ['private'], api: ['private'], cdn: ['private'] },
    cookieDomain: '.familita.cl', userPathTemplate: '/me/${USERNAME}/',
  }
}

describe('upgrade from 16: the family\'s network settings', () => {
  for (const apiPath of ['/api', '/api-mia/1234']) {
    it(`stay valid and keep their addresses (API path ${apiPath})`, () => {
      const converted = convertLegacyNetwork(buildLegacy(apiPath))
      const parsed = networkSettingsSchema.safeParse(converted)
      expect(parsed.success).toBe(true)
      if (!parsed.success) return
      expect(parsed.data.apiEntries).toContain(`https://regalos.familita.cl${apiPath}/v1`)
      expect(parsed.data.apiEntries).toContain(`http://10.0.18.0/24${apiPath}/v1`)
      expect(parsed.data.apiEntries).toContain('https://api.regalos.familita.cl/v1')
      expect(parsed.data.cdnEntries).toContain('https://regalos.familita.cl/cdn')
      expect(parsed.data.cdnEntries).toContain('https://regalos.familita.cl/s3')
      expect(parsed.data.cdnEntries).toContain('https://cdn.navidad.familita.cl')
      const blocking = findNetworkProblems(parsed.data, BUCKETS, BUILD_SEGMENTS).filter(problem => problem.code !== 'apiSessionUnshared')
      expect(blocking).toEqual([])
    })
  }
})
