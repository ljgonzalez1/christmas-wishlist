import { afterAll, describe, expect, it } from 'vitest'
import type { Gift } from '../../shared/contracts/gift'
import type { ItemList } from '../../shared/contracts/common'
import { createGift, createMember, database, signInAdmin } from '../support/fixtures'

afterAll(() => database.end())

describe('gifts and reservations', () => {
  it('a claimed gift cannot be claimed twice; by default the others no longer see it listed, the giver does', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const giver = await createMember(admin)
    const other = await createMember(admin)
    const gift = await createGift(owner.client)
    expect((await giver.client.post(`/api/v1/gifts/${gift.id}/reservation`)).status).toBe(200)
    expect((await other.client.post(`/api/v1/gifts/${gift.id}/reservation`)).status).toBe(409)
    const seenByOther = await other.client.get<ItemList<Gift>>(`/api/v1/gifts?owner=${owner.account.publicId}`)
    expect(seenByOther.body.items.some(item => item.id === gift.id)).toBe(false)
    const seenByGiver = await giver.client.get<ItemList<Gift>>(`/api/v1/gifts?owner=${owner.account.publicId}`)
    expect(seenByGiver.body.items.find(item => item.id === gift.id)?.reservation?.reservedByMe).toBe(true)
    const opened = await other.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(opened.body.isClaimed).toBe(true)
    expect(opened.body.reservation).toBeNull()
  })

  it('a gift needs the no-guarantee acknowledgement', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    await expect(createGift(owner.client, { acknowledgedNoGuarantee: false })).rejects.toThrow(/create gift 400|create gift 422/)
  })

  it('money: each giver keeps their own pledge, the range never changes for the others, releasing removes only that pledge', async () => {
    const admin = await signInAdmin()
    const [owner, first, second, third] = await Promise.all([createMember(admin), createMember(admin), createMember(admin), createMember(admin)])
    const gift = await createGift(owner.client, { kind: 'money', amountMin: 0, amountMax: 60000, price: undefined, store: undefined })
    expect(gift.money).toMatchObject({ min: 0, max: 60000 })
    expect((await first.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: 45000 })).status).toBe(200)
    // Above the maximum is allowed since 16.11 (the page asks the giver to confirm it); a negative amount never
    expect((await first.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: -1 })).status).toBe(422)
    const seenBySecond = await second.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(seenBySecond.body.money).toMatchObject({ min: 0, max: 60000, myPledge: null })
    expect(seenBySecond.body.isClaimed).toBe(false)
    expect((await first.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: 50000 })).status).toBe(200)
    expect((await third.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: 10000 })).status).toBe(200)
    expect((await third.client.delete(`/api/v1/gifts/${gift.id}/pledge`)).status).toBe(200)
    const seenByFirst = await first.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(seenByFirst.body.money?.myPledge?.amount).toBe(50000)
    const seenByThird = await third.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(seenByThird.body.money?.myPledge).toBeNull()
    expect((await second.client.post(`/api/v1/gifts/${gift.id}/reservation`)).status).toBe(400)
    expect((await owner.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: 1 })).status).toBe(400)
    const listed = await second.client.get<ItemList<Gift>>(`/api/v1/gifts?owner=${owner.account.publicId}`)
    expect(listed.body.items.some(item => item.id === gift.id)).toBe(true)
  })

  it('by default the owner learns neither that the gift is claimed nor who gives it; edits go through and tell the giver', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const giver = await createMember(admin)
    const gift = await createGift(owner.client)
    await giver.client.post(`/api/v1/gifts/${gift.id}/reservation`)
    const ownView = await owner.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(ownView.body.isClaimed).toBeNull()
    expect(ownView.body.hiddenGivers).toBe(0)
    expect(JSON.stringify(ownView.body)).not.toContain(giver.username)
    // 16.5: by default the name is locked once reserved; the description may always change
    expect((await owner.client.patch(`/api/v1/gifts/${gift.id}`, { notes: 'Mejor en azul' })).status).toBe(200)
    const [notice] = await database<{ kind: string }[]>`SELECT kind FROM notifications WHERE user_id = ${giver.account.id} ORDER BY created_at DESC LIMIT 1`
    expect(notice?.kind).toBe('gift_changed')
  })

  it('deleting a claimed gift only withdraws it; releasing it deletes it', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const giver = await createMember(admin)
    const gift = await createGift(owner.client)
    await giver.client.post(`/api/v1/gifts/${gift.id}/reservation`)
    expect((await owner.client.delete(`/api/v1/gifts/${gift.id}`)).status).toBe(200)
    expect((await owner.client.get(`/api/v1/gifts/${gift.id}`)).status).toBe(404)
    const giverView = await giver.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
    expect(giverView.body.isWithdrawn).toBe(true)
    expect((await giver.client.delete(`/api/v1/gifts/${gift.id}/reservation`)).status).toBe(200)
    const [row] = await database<{ total: number }[]>`SELECT count(*)::int AS total FROM gifts WHERE id = ${gift.id}`
    expect(row?.total).toBe(0)
  })

  it('split shares never add up to more than 100 %', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const giver = await createMember(admin)
    const gift = await createGift(owner.client)
    await giver.client.post(`/api/v1/gifts/${gift.id}/reservation`)
    const tooMuch = await giver.client.patch(`/api/v1/gifts/${gift.id}/split/share`, { shareBasisPoints: 10_001 })
    expect(tooMuch.status).toBeGreaterThanOrEqual(400)
  })

  it('members cannot read another member’s private routes (IDOR)', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const stranger = await createMember(admin)
    const gift = await createGift(owner.client)
    expect((await stranger.client.delete(`/api/v1/gifts/${gift.id}`)).status).toBeGreaterThanOrEqual(403)
    expect((await stranger.client.get('/api/v1/admin/users')).status).toBe(403)
  })
})
