import postgres from 'postgres'
import sharp from 'sharp'
import type { AdminAccountView } from '../../shared/contracts/admin'
import type { SignInResult } from '../../shared/contracts/account'
import type { Gift } from '../../shared/contracts/gift'
import { ADMIN, DATABASE_URL } from './env'
import { TestClient } from './http-client'

/** Direct access to the test database (mail log, ids) — the API never publishes those. */
export const database = postgres(DATABASE_URL, { max: 2, onnotice: () => undefined, transform: postgres.camel })

/** Meets the default member policy (2 apart and different of each class, no symbol at the edges…) and rates high. */
/** Meets the default rules (12–15 characters, two different and separate characters of each kind) */
export const MEMBER_PASSWORD = 'ca7#Lu2@Ro9!pa'
const MAIL_POLL_MS = 250
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
let sequence = 0

export function waitMilliseconds(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

/** A unique lower-case name usable as username ("t" + letters). */
export function createUniqueName(prefix = 't'): string {
  let remaining = Date.now() * 100 + (sequence++ % 100)
  let name = ''
  while (remaining > 0) {
    name = LETTERS[remaining % LETTERS.length] + name
    remaining = Math.floor(remaining / LETTERS.length)
  }
  return `${prefix}${name}`
}

export function createInstanceId(): string {
  return `inst${createUniqueName('x')}`.padEnd(20, 'x')
}

export function createJpeg(width = 900, height = 700): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 30, g: 140, b: 90 } } }).jpeg().toBuffer()
}

/** The text of the last e-mail of a template sent to an address (the test stack logs mail instead of sending it). */
export async function waitForMail(recipient: string, template: string, timeoutMs = 10_000): Promise<string> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const [row] = await database<{ bodyText: string | null }[]>`SELECT body_text FROM mail_log WHERE to_email = ${recipient} AND template = ${template} ORDER BY id DESC LIMIT 1`
    if (row?.bodyText) return row.bodyText
    await waitMilliseconds(MAIL_POLL_MS)
  }
  throw new Error(`E-mail ${template} to ${recipient} did not arrive`)
}

export function extractCode(mailText: string): string {
  return /(?:Tu código|Your code): (\d{6})/.exec(mailText)?.[1] ?? ''
}

export function extractLinkToken(mailText: string, path: string): string {
  const escapedPath = path.replace(/[/?.]/g, character => `\\${character}`)
  return new RegExp(`${escapedPath}\\?token=([A-Za-z0-9_-]{32,})`).exec(mailText)?.[1] ?? ''
}

export async function signInAdmin(): Promise<TestClient> {
  const client = new TestClient()
  const response = await client.post('/api/v1/auth/login', { login: ADMIN.username, password: ADMIN.password })
  if (response.status !== 200) throw new Error(`Admin sign-in failed: ${response.status}`)
  return client
}

export interface MemberSession {
  client: TestClient
  account: AdminAccountView
  username: string
  email: string | null
}

/** An account the admin creates (active at once) and a client signed in with it. */
export async function createMember(admin: TestClient, options: { withEmail?: boolean, name?: string } = {}): Promise<MemberSession> {
  const username = createUniqueName()
  const email = options.withEmail === false ? null : `${username}@example.com`
  const created = await admin.post<AdminAccountView>('/api/v1/admin/users', {
    username, password: MEMBER_PASSWORD, email, givenNames: options.name ?? 'Prueba', familyNames: username, mustChangePassword: false, notifyByEmail: false,
  })
  if (created.status !== 201) throw new Error(`create member ${created.status} ${JSON.stringify(created.body)}`)
  const client = new TestClient()
  const signedIn = await client.post<SignInResult>('/api/v1/auth/login', { login: username, password: MEMBER_PASSWORD })
  if (signedIn.status !== 200) throw new Error(`member sign-in ${signedIn.status}`)
  return { client, account: created.body, username, email }
}

export async function createGift(member: TestClient, data: Record<string, unknown> = {}): Promise<Gift> {
  const photo = await createJpeg()
  const response = await member.sendMultipart<Gift>('POST', '/api/v1/gifts', { name: `Regalo ${createUniqueName('g')}`, price: 15000, store: 'Tienda', priority: 2, acknowledgedNoGuarantee: true, ...data }, { field: 'photo', content: photo, type: 'image/jpeg', name: 'foto.jpg' })
  if (response.status !== 201) throw new Error(`create gift ${response.status} ${JSON.stringify(response.body)}`)
  return response.body
}
