import { afterAll, describe, expect, it } from 'vitest'
import type { PublicSettings } from '../../shared/contracts/settings'
import { LOCALE_CODES } from '../../shared/i18n/locale-codes'
import { database } from '../support/fixtures'
import { TestClient } from '../support/http-client'

afterAll(() => database.end())

describe('platform', () => {
  it('health and public settings answer without a session', async () => {
    const client = new TestClient()
    expect((await client.get('/api/v1/health')).status).toBe(200)
    const settings = await client.get<PublicSettings>('/api/v1/settings')
    expect(LOCALE_CODES).toContain(settings.body.defaultLocale)
    expect(settings.body.deploymentId).toMatch(/\w{8,}/)
  })

  it('blocks indexing by default (robots, header and meta)', async () => {
    const client = new TestClient()
    expect((await client.get<string>('/robots.txt')).body).toContain('Disallow: /')
    const home = await client.get<string>('/')
    expect(home.headers.get('x-robots-tag') ?? '').toContain('noindex')
    expect(home.body).toContain('noindex')
  })

  it('sends the security headers', async () => {
    const home = await new TestClient().get('/')
    expect(home.headers.get('content-security-policy')).toContain('frame-ancestors \'self\'')
    expect(home.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('renders every public page on the server with the English routes', async () => {
    const client = new TestClient()
    for (const path of ['/', '/about', '/auth', '/auth/create', '/auth/forgot']) {
      const page = await client.get<string>(path)
      expect(page.status).toBe(200)
      expect(page.body).toContain('id="__nuxt"')
    }
  })

  it('private pages answer 401 to guests (server-rendered error page)', async () => {
    const page = await new TestClient().get<string>('/explore')
    expect(page.status).toBe(401)
  })

  it('serves the system files from the assets bucket at the file entry', async () => {
    const settings = await new TestClient().get<PublicSettings>('/api/v1/settings')
    const { cdnEntries, buckets } = settings.body.network
    expect(cdnEntries).toEqual(['/cdn'])
    const icon = await fetch(`${new TestClient().baseUrl}/cdn/${buckets.assets}/icon-192.png`)
    expect(icon.status).toBe(200)
    expect(icon.headers.get('content-type')).toBe('image/png')
  })

  it('answers neither the internal API nor the internal file paths from outside the app', async () => {
    // The health check answers on the loopback only (the container's own check): from outside it is 404 too
    const isLoopback = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(new TestClient().baseUrl).hostname)
    for (const path of ['/_api/v1/settings', '/_cdn/assets/icon-192.png', ...(isLoopback ? [] : ['/_api/v1/health'])]) {
      const answer = await fetch(`${new TestClient().baseUrl}${path}`, { redirect: 'manual' })
      expect(answer.status).toBe(404)
    }
    // Even with a guessed key
    const forged = await fetch(`${new TestClient().baseUrl}/_api/v1/settings`, { headers: { 'x-ln-internal': 'a'.repeat(64) } })
    expect(forged.status).toBe(404)
  })
})
