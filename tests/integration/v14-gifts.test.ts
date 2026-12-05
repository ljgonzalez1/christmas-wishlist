import { afterAll, describe, expect, it } from 'vitest'
import type { MoneyGivingRow } from '../../shared/contracts/admin'
import type { ItemList } from '../../shared/contracts/common'
import type { Gift } from '../../shared/contracts/gift'
import { createGift, createMember, database, signInAdmin } from '../support/fixtures'

afterAll(() => database.end())

const buildReservationPath = (gift: Gift, quantity?: number): string => `/api/v1/gifts/${gift.id}/reservation${quantity === undefined ? '' : `?quantity=${quantity}`}`

describe('v14: quantities, gift cards and money', () => {
  it('follows the 15 steps of the request with the multiplier switched off and on', async () => {
    const admin = await signInAdmin()
    const setMultiplier = async (mode: 'available' | 'off'): Promise<void> => {
      expect((await admin.patch('/api/v1/admin/settings', { quantityMode: mode })).status).toBe(200)
    }
    const [owner, giverA, giverB, giverC, giverD] = await Promise.all([1, 2, 3, 4, 5].map(() => createMember(admin)))
    try {
      await setMultiplier('available') // 1
      const gift = await createGift(owner.client, { quantity: 5, partialOk: true }) // 2
      expect(gift.units).toMatchObject({ quantity: 5, partialOk: true })
      expect((await giverA.client.post(buildReservationPath(gift), { quantity: 1 })).status).toBe(200) // 3
      expect((await giverB.client.post(buildReservationPath(gift), { quantity: 2 })).status).toBe(200) // 4
      await setMultiplier('off') // 5
      expect((await giverC.client.post(buildReservationPath(gift), { quantity: 1 })).status).toBe(422) // 6: not one…
      expect((await giverC.client.post(buildReservationPath(gift), {})).status).toBe(200) // …the 2 still free
      expect((await giverA.client.delete(buildReservationPath(gift, 1))).status).toBe(200) // A held only 1: all of it (7)
      expect((await giverB.client.delete(buildReservationPath(gift, 1))).status).toBe(422) // B: all or nothing…
      expect((await giverB.client.delete(buildReservationPath(gift))).status).toBe(200) // …so both (8): 3 free
      expect((await giverC.client.post(buildReservationPath(gift), {})).status).toBe(200) // 9: x2 + x3
      expect((await giverC.client.get<Gift>(`/api/v1/gifts/${gift.id}`)).body.reservation?.quantity).toBe(5)
      expect((await giverC.client.delete(buildReservationPath(gift, 2))).status).toBe(422) // 10
      expect((await giverC.client.delete(buildReservationPath(gift))).status).toBe(200) // 11
      await setMultiplier('available') // 12
      expect((await giverD.client.post(buildReservationPath(gift), { quantity: 4 })).status).toBe(200) // 13
      await setMultiplier('off') // 14
      const seen = await giverA.client.get<Gift>(`/api/v1/gifts/${gift.id}`) // 15: one unit left for anyone
      expect(seen.body.units).toMatchObject({ quantity: 5, free: 1 })
      // 16.5: the units of a gift somebody holds are locked by default (the edit rules)
      expect((await owner.client.patch(`/api/v1/gifts/${gift.id}`, { quantity: 6 })).status).toBe(423)
      expect((await owner.client.get<Gift>(`/api/v1/gifts/${gift.id}`)).body.units.quantity).toBe(5) // kept while off
    }
    finally {
      await setMultiplier('available')
    }
  })

  it('asks the owner whether several units go together, and never drops below what is held', async () => {
    const admin = await signInAdmin()
    const [owner, giver] = await Promise.all([createMember(admin), createMember(admin)])
    await expect(createGift(owner.client, { quantity: 3 })).rejects.toThrow(/create gift 422/)
    const gift = await createGift(owner.client, { quantity: 3, partialOk: false })
    expect((await giver.client.post(buildReservationPath(gift), { quantity: 1 })).status).toBe(422)
    expect((await giver.client.post(buildReservationPath(gift), {})).status).toBe(200)
    const lowered = await owner.client.patch<{ data?: { fieldErrors?: Record<string, string> } }>(`/api/v1/gifts/${gift.id}`, { quantity: 2 })
    // 16.5: locked by the default edit rules before the units are even compared
    expect(lowered.status).toBe(423)
    // Owners who may not see claims learn only that it cannot go that low, never how many were taken
    const { fieldErrors = {} } = lowered.body.data ?? {}
    expect(fieldErrors.quantity ?? '').not.toMatch(/\d/)
  })

  it('a gift card is claimed once for an amount inside its range and carries its fixed picture', async () => {
    const admin = await signInAdmin()
    const [owner, first, second] = await Promise.all([createMember(admin), createMember(admin), createMember(admin)])
    const gift = await createGift(owner.client, { kind: 'giftcard', name: undefined, price: undefined, store: 'Librería', url: 'https://libreria.invalid/', amountMin: 10000, amountMax: 30000 })
    expect(gift).toMatchObject({ kind: 'giftcard', name: null, giftCard: { min: 10000, max: 30000 } })
    expect(gift.photoUrl).toBeTruthy()
    expect((await first.client.post(buildReservationPath(gift), {})).status).toBe(422)
    // Under the minimum never; above the maximum is allowed since 16.11 (the page asks to confirm it)
    expect((await first.client.post(buildReservationPath(gift), { amount: 5000 })).status).toBe(422)
    expect((await first.client.post(buildReservationPath(gift), { amount: 20000 })).status).toBe(200)
    expect((await second.client.post(buildReservationPath(gift), { amount: 15000 })).status).toBe(409)
    expect((await first.client.get<Gift>(`/api/v1/gifts/${gift.id}`)).body.reservation?.amount).toBe(20000)
    const rows = await admin.get<ItemList<MoneyGivingRow>>('/api/v1/admin/money')
    expect(rows.body.items.some(row => row.giftId === gift.id && row.kind === 'giftcard' && row.amount === 20000)).toBe(true)
    expect((await first.client.get('/api/v1/admin/money')).status).toBe(403)
  })

  it('money leaves only the giver’s available list once pledged, and needs a maximum', async () => {
    const admin = await signInAdmin()
    const [owner, giver, other] = await Promise.all([createMember(admin), createMember(admin), createMember(admin)])
    await expect(createGift(owner.client, { kind: 'money', name: undefined, price: undefined, store: undefined, amountMin: 0 })).rejects.toThrow(/create gift 422/)
    const gift = await createGift(owner.client, { kind: 'money', name: undefined, price: undefined, store: undefined, amountMin: 0, amountMax: 90000 })
    expect(gift.photoUrl).toBeTruthy()
    expect((await giver.client.put(`/api/v1/gifts/${gift.id}/pledge`, { amount: 30000 })).status).toBe(200)
    const rows = await admin.get<ItemList<MoneyGivingRow>>('/api/v1/admin/money')
    expect(rows.body.items.find(row => row.giftId === gift.id)).toMatchObject({ kind: 'money', amount: 30000 })
    for (const member of [giver, other]) {
      const listed = await member.client.get<ItemList<Gift>>(`/api/v1/gifts?owner=${owner.account.publicId}`)
      expect(listed.body.items.some(item => item.id === gift.id)).toBe(true)
    }
    expect((await other.client.get<Gift>(`/api/v1/gifts/${gift.id}`)).body.money?.myPledge).toBeNull()
  })
})
