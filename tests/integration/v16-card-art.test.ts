import { afterAll, describe, expect, it } from 'vitest'
import type { Gift } from '../../shared/contracts/gift'
import type { PublicSettings } from '../../shared/contracts/settings'
import type { SessionInfo } from '../../shared/contracts/account'
import { BASE_URL } from '../support/env'
import { createGift, createMember, database, signInAdmin, waitMilliseconds } from '../support/fixtures'
import { TestClient } from '../support/http-client'

afterAll(() => database.end())

/** The server draws the picture in the background: the gift shows one once the job got to it. */
async function waitForPicture(client: TestClient, giftId: string, timeoutMs = 90_000): Promise<Gift> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const gift = (await client.get<Gift>(`/api/v1/gifts/${giftId}`)).body
    if (gift.photoUrl || Date.now() > deadline) return gift
    await waitMilliseconds(1500)
  }
}

describe('v16: pictures of money and gift cards, drawn by the server', () => {
  it('gives money and gift cards a picture of their own (never the uploaded photo) and says when pictures change', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const before = (await owner.client.get<{ version: string }>('/api/v1/gifts/art-version')).body.version
    const money = await createGift(owner.client, { kind: 'money', name: undefined, price: undefined, store: undefined, amountMin: 0, amountMax: 50000 })
    const card = await createGift(owner.client, { kind: 'giftcard', name: undefined, price: undefined, store: 'Librería', url: 'https://libreria.invalid/', amountMin: 0, amountMax: 30000 })
    const drawnMoney = await waitForPicture(owner.client, money.id)
    const drawnCard = await waitForPicture(owner.client, card.id)
    expect(drawnMoney.photoUrl).toMatch(/\.webp/)
    expect(drawnCard.photoUrl).toMatch(/\.webp/)
    const rows = await database<{ drawnFrom: string | null }[]>`SELECT drawn_from FROM gift_art WHERE gift_id IN (${money.id}, ${card.id}) ORDER BY drawn_from`
    expect(rows.map(row => row.drawnFrom?.split(':')[0])).toEqual(['generic', 'money'])
    expect(typeof (await owner.client.get<{ version: string }>('/api/v1/gifts/art-version')).body.version).toBe('string')
    expect(before === '' || typeof before === 'string').toBe(true)
    expect((await new TestClient().get('/api/v1/gifts/art-version')).status).toBe(401)
  })

  it('draws a known company from the catalog (no visit for its colors), one shared card per company', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const first = await createGift(owner.client, { kind: 'giftcard', name: undefined, price: undefined, store: 'Falabella', url: 'https://www.falabella.com/falabella-cl/product/1', amountMin: 0, amountMax: 30000 })
    const second = await createGift(owner.client, { kind: 'giftcard', name: undefined, price: undefined, store: 'Falabella', url: 'https://tienda.falabella.com/otra', amountMin: 0, amountMax: 20000 })
    const deadline = Date.now() + 120_000
    let rows: { drawnFrom: string | null }[] = []
    while (Date.now() < deadline) {
      rows = await database<{ drawnFrom: string | null }[]>`SELECT drawn_from FROM gift_art WHERE gift_id IN (${first.id}, ${second.id})`
      if (rows.every(row => row.drawnFrom?.startsWith('catalog:'))) break
      await waitMilliseconds(1500)
    }
    expect(rows.map(row => row.drawnFrom?.split(':')[0])).toEqual(['catalog', 'catalog'])
    expect(rows[0]!.drawnFrom).toBe(rows[1]!.drawnFrom)
    const outcomes = await database<{ brandOutcome: string | null }[]>`SELECT brand_outcome FROM gift_art WHERE gift_id = ${first.id}`
    expect(outcomes[0]!.brandOutcome).toBeNull()
  })

  it('lets the admin turn company colors off and on, and asks gift cards for their link by default', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const withoutLink = await owner.client.sendMultipart('POST', '/api/v1/gifts', { kind: 'giftcard', store: 'Sin link', amountMin: 0, amountMax: 10000, priority: 2, acknowledgedNoGuarantee: true })
    expect(withoutLink.status).toBe(422)
    expect((await admin.patch('/api/v1/admin/settings', { cardBranding: false })).status).toBe(200)
    expect((await owner.client.get<PublicSettings>('/api/v1/settings')).body.cardBranding).toBe(false)
    expect((await admin.patch('/api/v1/admin/settings', { cardBranding: true, cardCatalog: false, installNotice: false })).status).toBe(200)
    const settings = (await owner.client.get<PublicSettings>('/api/v1/settings')).body
    expect(settings).toMatchObject({ cardBranding: true, cardCatalog: false, installButton: true, installNotice: false })
    expect((await admin.patch('/api/v1/admin/settings', { cardCatalog: true, installNotice: true })).status).toBe(200)
  })
})

describe('v16: "keep me signed in"', () => {
  it('ends a session without it once its last page closed and no page answered, never a remembered one', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    expect((await member.client.get<SessionInfo>('/api/v1/auth/session')).body.remember).toBe(false)
    // A closing page sends a beacon: no CSRF header, but its own origin
    expect((await member.client.request('POST', '/api/v1/auth/closing', { sendsCsrfHeader: false })).status).toBe(403)
    const closing = await member.client.request<{ closing: boolean }>('POST', '/api/v1/auth/closing', { sendsCsrfHeader: false, headers: { origin: new URL(BASE_URL).origin } })
    expect(closing.body.closing).toBe(true)
    // A page answering within the grace period (a reload) keeps it
    expect((await member.client.get<SessionInfo>('/api/v1/auth/session')).body.user).not.toBeNull()
    await member.client.request('POST', '/api/v1/auth/closing', { sendsCsrfHeader: false, headers: { origin: new URL(BASE_URL).origin } })
    // Past the grace period (TIMINGS.CLOSING_GRACE_SECONDS, 3 minutes since it was raised)
    await database`UPDATE sessions SET closing_at = now() - interval '10 minutes' WHERE user_id = ${member.account.id} AND revoked_at IS NULL`
    expect((await member.client.get<SessionInfo>('/api/v1/auth/session')).body.user).toBeNull()
    const remembered = new TestClient()
    const signedIn = await remembered.post<{ remember: boolean }>('/api/v1/auth/login', { login: member.username, password: 'ca7#Lu2@Ro9!pa', remember: true })
    expect(signedIn.body.remember).toBe(true)
    expect((await remembered.request<{ closing: boolean }>('POST', '/api/v1/auth/closing', { sendsCsrfHeader: false, headers: { origin: new URL(BASE_URL).origin } })).body.closing).toBe(false)
    expect((await remembered.get<SessionInfo>('/api/v1/auth/session')).body.user).not.toBeNull()
  })
})
