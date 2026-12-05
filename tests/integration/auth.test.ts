import { afterAll, describe, expect, it } from 'vitest'
import type { CredentialChangeResult } from '../../shared/contracts/common'
import type { SessionInfo, SignInResult } from '../../shared/contracts/account'
import { LOGIN_LOCK_SECONDS, LOGIN_MAX_FAILURES } from '../../shared/constants/limits'
import { createInstanceId, createMember, createUniqueName, database, extractCode, MEMBER_PASSWORD, signInAdmin, waitForMail } from '../support/fixtures'
import { TestClient } from '../support/http-client'

interface ErrorBody {
  message: string
  data?: { code?: string, seconds?: number, fieldErrors?: Record<string, string> }
}

afterAll(() => database.end())

describe('protection', () => {
  it('rejects API writes without the anti-CSRF header', async () => {
    const client = new TestClient()
    const response = await client.request<ErrorBody>('POST', '/api/v1/auth/login', { json: { login: 'x', password: 'y' }, sendsCsrfHeader: false })
    expect(response.status).toBe(403)
  })

  it('answers wrong credentials generically, then locks for at most 30 seconds after 5 failures', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    const attacker = new TestClient()
    const unknown = await attacker.post<ErrorBody>('/api/v1/auth/login', { login: createUniqueName(), password: 'nope' })
    const wrong = await attacker.post<ErrorBody>('/api/v1/auth/login', { login: member.username, password: 'nope' })
    expect(unknown.status).toBe(401)
    expect(wrong.body.message).toBe(unknown.body.message)
    for (let attempt = 1; attempt < LOGIN_MAX_FAILURES; attempt++) await attacker.post('/api/v1/auth/login', { login: member.username, password: 'nope' })
    const locked = await attacker.post<ErrorBody>('/api/v1/auth/login', { login: member.username, password: MEMBER_PASSWORD })
    expect(locked.status).toBe(423)
    expect(locked.body.data?.seconds).toBeLessThanOrEqual(LOGIN_LOCK_SECONDS)
    await database`UPDATE users SET locked_until = NULL, failed_logins = 0 WHERE id = ${member.account.id}`
  })
})

describe('session', () => {
  it('a sign-in applies at once: the session endpoint already knows the account', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    const session = await member.client.get<SessionInfo>('/api/v1/auth/session')
    expect(session.body.user?.username).toBe(member.username)
  })

  it('"keep me signed in" sets a persistent cookie; otherwise a browser-session cookie', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    const persistent = await new TestClient().post<SignInResult>('/api/v1/auth/login', { login: member.username, password: MEMBER_PASSWORD, remember: true })
    const temporary = await new TestClient().post<SignInResult>('/api/v1/auth/login', { login: member.username, password: MEMBER_PASSWORD })
    const findSessionCookie = (response: { headers: Headers }) => response.headers.getSetCookie().find(cookie => cookie.startsWith('ln_session=')) ?? ''
    expect(findSessionCookie(persistent)).toMatch(/max-age=[1-9]\d*/i)
    expect(findSessionCookie(temporary)).not.toMatch(/max-age=/i)
    expect(findSessionCookie(persistent)).toMatch(/httponly/i)
  })

  it('changing the password of an account without e-mail closes every session at once', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin, { withEmail: false })
    const otherDevice = new TestClient()
    await otherDevice.post('/api/v1/auth/login', { login: member.username, password: MEMBER_PASSWORD })
    const newPassword = 'mo5#Te3@Va8!li'
    const changed = await member.client.post<CredentialChangeResult>('/api/v1/me/password', { currentPassword: MEMBER_PASSWORD, password: newPassword, passwordConfirm: newPassword })
    expect(changed.body.signedOut).toBe(true)
    expect((await otherDevice.get<SessionInfo>('/api/v1/auth/session')).body.user).toBeNull()
    expect((await member.client.get<SessionInfo>('/api/v1/auth/session')).body.user).toBeNull()
    expect((await new TestClient().post('/api/v1/auth/login', { login: member.username, password: newPassword })).status).toBe(200)
  })

  it('the server enforces the member password policy and names a character it does not accept', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin, { withEmail: false })
    const weak = await member.client.post<ErrorBody>('/api/v1/me/password', { currentPassword: MEMBER_PASSWORD, password: 'abc', passwordConfirm: 'abc' })
    expect(weak.status).toBe(422)
    const accented = 'pino4#Reno8@Nube3!Marñ'
    const rejected = await member.client.post<ErrorBody>('/api/v1/me/password', { currentPassword: MEMBER_PASSWORD, password: accented, passwordConfirm: accented })
    expect(rejected.body.data?.fieldErrors?.password).toContain('ñ')
  })
})

describe('registration', () => {
  it('6-digit codes are e-mailed with a generic answer and the sender, at most one every 2 minutes per address', async () => {
    const email = `${createUniqueName()}@example.com`
    const client = new TestClient()
    const first = await client.post<{ ttlMinutes: number, resendInSeconds: number, sender: { address: string } }>('/api/v1/auth/register/start', { email, instanceId: createInstanceId() })
    const second = await client.post('/api/v1/auth/register/start', { email, instanceId: createInstanceId() })
    expect(first.status).toBe(200)
    expect(first.body).toMatchObject({ ttlMinutes: 30, resendInSeconds: 120 })
    expect(first.body.sender.address).toContain('@')
    expect(second.status).toBe(429)
    expect(extractCode(await waitForMail(email, 'verify_email'))).toMatch(/^\d{6}$/)
  })

  it('a wrong code is refused; the right one gives the registration ticket', async () => {
    const email = `${createUniqueName()}@example.com`
    const client = new TestClient()
    await client.post('/api/v1/auth/register/start', { email, instanceId: createInstanceId() })
    const code = extractCode(await waitForMail(email, 'verify_email'))
    const wrong = code === '000000' ? '111111' : '000000'
    expect((await client.post('/api/v1/auth/register/verify', { email, code: wrong })).status).toBeGreaterThanOrEqual(400)
    expect((await client.post('/api/v1/auth/register/verify', { email, code })).status).toBe(200)
  })
})
