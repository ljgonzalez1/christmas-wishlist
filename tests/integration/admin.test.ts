import { afterAll, afterEach, describe, expect, it } from 'vitest'
import type { AdminSystemInfo, LogCopyView, MailSettingsView, SystemAlertDetail } from '../../shared/contracts/admin'
import type { ActionResult } from '../../shared/contracts/common'
import type { InfrastructureView } from '../../shared/contracts/infrastructure'
import type { AdminPasswordPolicyView, PasswordPolicyInfo } from '../../shared/contracts/password'
import { createMember, database, signInAdmin, MEMBER_PASSWORD } from '../support/fixtures'
import { ADMIN } from '../support/env'
import { TestClient } from '../support/http-client'

interface ErrorBody {
  data?: { fieldErrors?: Record<string, string> }
}

afterAll(() => database.end())

async function restorePolicy(admin: TestClient): Promise<void> {
  await admin.delete('/api/v1/admin/password-policy')
  await admin.delete('/api/v1/admin/password-dictionary')
}

describe('administration', () => {
  it('only the admin reaches the admin API', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    expect((await new TestClient().get('/api/v1/admin/stats')).status).toBe(401)
    expect((await member.client.get('/api/v1/admin/stats')).status).toBe(403)
    expect((await admin.get('/api/v1/admin/stats')).status).toBe(200)
  })

  it('the admin cannot block or delete itself', async () => {
    const admin = await signInAdmin()
    const [row] = await database<{ id: string }[]>`SELECT id FROM users WHERE role = 'admin'`
    expect((await admin.post(`/api/v1/admin/users/${row!.id}/action`, { action: 'block' })).status).toBeGreaterThanOrEqual(400)
    expect((await admin.delete(`/api/v1/admin/users/${row!.id}`)).status).toBeGreaterThanOrEqual(400)
  })
})

describe('password policy with quantities', () => {
  // F.I.R.S.T. (16.13.1): the policy goes back after every test, even one that failed half-way
  afterEach(async () => {
    await restorePolicy(await signInAdmin())
  })

  it('saves per-class minimums and members see them in the public policy', async () => {
    const admin = await signInAdmin()
    const saved = await admin.patch<AdminPasswordPolicyView>('/api/v1/admin/password-policy', { rules: { classes: { digit: { minimum: 4, requireDistinct: false } } } })
    expect(saved.status).toBe(200)
    const publicPolicy = await new TestClient().get<PasswordPolicyInfo>('/api/v1/password/policy')
    expect(publicPolicy.body.policy.rules.classes.digit.minimum).toBe(4)
    expect(publicPolicy.body.policy.rules.classes.digit.requireSeparated).toBe(true)
  })

  it('rejects contradictory rules (class minimums above the maximum length)', async () => {
    const admin = await signInAdmin()
    expect((await admin.patch('/api/v1/admin/password-policy', { rules: { length: { minimum: 4, maximum: 6 } } })).status).toBe(422)
  })

  it('a stored password that breaks NEW rules still signs in (rules apply only when a password is created)', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin, { withEmail: false })
    expect((await admin.patch('/api/v1/admin/password-policy', { rules: { length: { minimum: 15, maximum: 40 }, classes: { digit: { minimum: 6 } } } })).status).toBe(200)
    expect((await new TestClient().post('/api/v1/auth/login', { login: member.username, password: MEMBER_PASSWORD })).status).toBe(200)
  })

  it('an uploaded .txt dictionary blocks its passwords while dictionaries are on', async () => {
    const admin = await signInAdmin()
    const forbidden = 'pi4#Re8@Nu3!ma'
    const form = new FormData()
    form.append('file', new Blob([`${forbidden}\notra-clave\n`], { type: 'text/plain' }), 'lista.txt')
    expect((await admin.request('PUT', '/api/v1/admin/password-dictionary', { form })).status).toBe(200)
    await admin.patch('/api/v1/admin/password-policy', { dictionaries: { enabled: true, custom: true } })
    const member = await createMember(admin, { withEmail: false })
    const change = await member.client.post<ErrorBody>('/api/v1/me/password', { currentPassword: MEMBER_PASSWORD, password: forbidden, passwordConfirm: forbidden })
    expect(change.status).toBe(422)
  })
})

describe('mail', () => {
  it('the test e-mail says where its links go and carries the "open in the browser" link by default', async () => {
    const admin = await signInAdmin()
    const settings = await admin.get<MailSettingsView>('/api/v1/admin/mail')
    expect(settings.body.webViewEnabled).toBe(true)
    // The test stack only has local addresses: the panel says so instead of mailing localhost links silently
    expect(settings.body.isLinkOriginPublic).toBe(false)
    expect(settings.body.linkOrigin).toMatch(/^http:\/\/(?:localhost|127\.0\.0\.1)/)
    const sent = await admin.post<ActionResult>('/api/v1/admin/mail/test', { to: 'prueba@example.com' })
    expect(sent.status).toBe(200)
    expect(sent.body.message).toContain(settings.body.linkOrigin)
    expect(sent.body.message).toMatch(/Incluye el enlace para verlo en el navegador|It carries the link to open it in the browser/)
  })
})

describe('logs', () => {
  it('the admin opens a copy of the log at a random uuid on the photo address (no password dialog, no redirect)', async () => {
    const admin = await signInAdmin()
    const info = await admin.get<AdminSystemInfo>('/api/v1/admin/system')
    expect(info.status).toBe(200)
    const current = info.body.logs.files.find(file => file.isCurrent)
    expect(current?.name).toBe('lista.log')
    const published = await admin.post<LogCopyView>('/api/v1/admin/system/logs', { name: 'lista.log' })
    expect(published.status).toBe(200)
    expect(published.body.url).toMatch(/\/_logs\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.log$/)
    const path = new URL(published.body.url, new TestClient().baseUrl).pathname
    // In the app bucket, at the file entry the test site uses (/cdn/<app bucket>/_logs/…)
    expect(path).toMatch(/^\/cdn\/app\/_logs\//)
    // Anyone with the uuid reads it (it is the secret), nobody can list or guess one
    const copy = await fetch(`${new TestClient().baseUrl}${path}`, { redirect: 'manual' })
    expect(copy.status).toBe(200)
    expect(copy.headers.get('content-type')).toMatch(/^text\/plain/)
    expect(copy.headers.get('cache-control')).toMatch(/no-store/)
    expect(copy.headers.get('x-robots-tag')).toMatch(/noindex/)
    expect(await copy.text()).toMatch(/INFO|DEBUG|WARN|ERROR/)
    const download = await fetch(`${new TestClient().baseUrl}${path}?download=1`, { redirect: 'manual' })
    expect(download.headers.get('content-disposition')).toMatch(/^attachment; filename="lista-\d{8}T\d{6}Z\.log"$/)
    const guessed = await fetch(`${new TestClient().baseUrl}/cdn/app/_logs/00000000-0000-4000-8000-000000000000.log`, { redirect: 'manual' })
    expect(guessed.status).toBe(404)
    // A newer copy of the same file replaces the older one
    const again = await admin.post<LogCopyView>('/api/v1/admin/system/logs', { name: 'lista.log' })
    expect(again.body.url).not.toBe(published.body.url)
    expect((await fetch(`${new TestClient().baseUrl}${path}`, { redirect: 'manual' })).status).toBe(404)
  })

  it('only the admin can publish a copy, and only of a real log file', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin, { withEmail: false })
    expect((await member.client.post('/api/v1/admin/system/logs', { name: 'lista.log' })).status).toBe(403)
    expect((await new TestClient().post('/api/v1/admin/system/logs', { name: 'lista.log' })).status).toBe(401)
    expect((await admin.post('/api/v1/admin/system/logs', { name: '../etc/passwd' })).status).toBe(422)
  })

  it('each problem opens with its stored detail and its lines in the log', async () => {
    const admin = await signInAdmin()
    // HEAD on a root alias used to throw "headers already sent" in a response hook: it must not any more
    expect((await fetch(`${new TestClient().baseUrl}/favicon.ico`, { method: 'HEAD' })).status).toBe(200)
    const info = await admin.get<AdminSystemInfo>('/api/v1/admin/system')
    expect(info.body.alerts.some(alert => alert.summary.includes('Cannot set headers'))).toBe(false)
    const missing = await admin.get('/api/v1/admin/system/alerts/0123456789abcdef0123456789abcdef')
    expect(missing.status).toBe(404)
    const alert = info.body.alerts[0]
    if (!alert) return
    const detail = await admin.get<SystemAlertDetail>(`/api/v1/admin/system/alerts/${alert.fingerprint}`)
    expect(detail.status).toBe(200)
    expect(detail.body.alert.fingerprint).toBe(alert.fingerprint)
    expect(typeof detail.body.detail).toBe('string')
    expect(Array.isArray(detail.body.log.entries)).toBe(true)
    expect(detail.body.log.files[0]).toBe('lista.log')
  })

  it('refuses network settings whose paths clash or would hide a page of the site or of a member', async () => {
    const admin = await signInAdmin()
    const view = await admin.get<InfrastructureView>('/api/v1/admin/infrastructure')
    expect(view.status).toBe(200)
    const save = (changes: Partial<InfrastructureView['network']>) => admin.put<ErrorBody>('/api/v1/admin/infrastructure/network', {
      network: { ...view.body.network, ...changes }, currentPassword: ADMIN.password,
    })
    // A page of the site (from the build's own list), a bucket path under the API, a member's name
    const reserved = await save({ apiEntries: ['/auth', ...view.body.network.apiEntries] })
    expect(reserved.status).toBe(422)
    expect(reserved.body.data?.fieldErrors?.['network.apiEntries']).toContain('/auth')
    const overlap = await save({ apiEntries: ['/cdn', ...view.body.network.apiEntries] })
    expect(overlap.status).toBe(422)
    expect(overlap.body.data?.fieldErrors?.['network.cdnEntries']).toContain('/cdn')
    const member = await createMember(admin)
    const taken = await save({ apiEntries: [`/${member.username}`, ...view.body.network.apiEntries] })
    expect(taken.status).toBe(422)
    expect(taken.body.data?.fieldErrors?.['network.apiEntries']).toContain(member.username)
    // Nobody can be called like a path the site uses now: the file prefix of the test site
    const named = await admin.post<ErrorBody>('/api/v1/admin/users', {
      username: 'cdn', password: MEMBER_PASSWORD, email: null, givenNames: 'Cdn', familyNames: 'Path', mustChangePassword: false, notifyByEmail: false,
    })
    expect(named.status).toBe(422)
    expect(named.body.data?.fieldErrors?.username).toBeTruthy()
  })
})
