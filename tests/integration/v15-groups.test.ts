import { afterAll, describe, expect, it } from 'vitest'
import type { ItemList } from '../../shared/contracts/common'
import type { Gift, GiftGroupSummary } from '../../shared/contracts/gift'
import { ADMIN } from '../support/env'
import { createGift, createMember, createUniqueName, database, signInAdmin, type MemberSession } from '../support/fixtures'

afterAll(() => database.end())

type Pick = { option: Gift, quantity: number }

function reserveOptions(giver: MemberSession, groupId: string, picks: Pick[]) {
  return giver.client.post(`/api/v1/gift-groups/${groupId}/reservation`, { picks: picks.map(pick => ({ giftId: pick.option.id, quantity: pick.quantity })) })
}

/** A handbag in several colors: the first option creates the group, the rest join it. */
async function createHandbag(owner: MemberSession, units: { quantity: number, partialOk?: boolean }, colors: string[]): Promise<Gift[]> {
  const [firstColor, ...others] = colors
  const first = await createGift(owner.client, { name: `Cartera ${firstColor}`, newGroupName: `Cartera ${createUniqueName('c')}`, ...units })
  const rest = await Promise.all(others.map(color => createGift(owner.client, { name: `Cartera ${color}`, groupId: first.group?.id })))
  rest.unshift(first)
  return rest
}

describe('v15: groups of options', () => {
  it('3x handbag, some at a time: 1 red + 1 green, then 1 red completes it', async () => {
    const admin = await signInAdmin()
    const [owner, first, second, third] = await Promise.all([1, 2, 3, 4].map(() => createMember(admin)))
    const [green, red, blue] = await createHandbag(owner, { quantity: 3, partialOk: true }, ['verde', 'roja', 'azul', 'café'])
    const groupId = green!.group!.id
    expect(blue!.units).toMatchObject({ quantity: 3, partialOk: true })
    expect((await reserveOptions(first, groupId, [{ option: red!, quantity: 1 }, { option: green!, quantity: 1 }])).status).toBe(200)
    expect((await reserveOptions(second, groupId, [{ option: blue!, quantity: 2 }])).status).toBe(422)
    expect((await reserveOptions(second, groupId, [{ option: red!, quantity: 1 }])).status).toBe(200)
    expect((await reserveOptions(third, groupId, [{ option: blue!, quantity: 1 }])).status).toBe(409)
    const seen = await first.client.get<ItemList<Gift>>(`/api/v1/gifts?group=${groupId}&scope=all`)
    expect(seen.body.items.every(option => option.units.free === 0)).toBe(true)
    expect(seen.body.items.find(option => option.id === red!.id)?.reservation?.quantity).toBe(1)
  })

  it('all together: one giver chooses the n units in any mix (1 green + 2 red) and releases them as one', async () => {
    const admin = await signInAdmin()
    const [owner, giver] = await Promise.all([createMember(admin), createMember(admin)])
    const [green, red] = await createHandbag(owner, { quantity: 3, partialOk: false }, ['verde', 'roja'])
    const groupId = green!.group!.id
    expect((await reserveOptions(giver, groupId, [{ option: green!, quantity: 1 }])).status).toBe(422)
    expect((await reserveOptions(giver, groupId, [{ option: green!, quantity: 1 }, { option: red!, quantity: 2 }])).status).toBe(200)
    expect((await giver.client.delete(`/api/v1/gifts/${red!.id}/reservation`)).status).toBe(422)
    expect((await giver.client.delete(`/api/v1/gift-groups/${groupId}/reservation`)).status).toBe(200)
    const after = await giver.client.get<Gift>(`/api/v1/gifts/${green!.id}`)
    expect(after.body.units).toMatchObject({ quantity: 3, free: 3, held: 0 })
  })

  it('one multiplier for the whole group, options that stay put while given, and only items as options', async () => {
    const admin = await signInAdmin()
    const [owner, giver] = await Promise.all([createMember(admin), createMember(admin)])
    const [green, red] = await createHandbag(owner, { quantity: 2, partialOk: true }, ['verde', 'roja'])
    const groupId = green!.group!.id
    expect((await owner.client.patch(`/api/v1/gifts/${red!.id}`, { quantity: 4 })).status).toBe(200)
    expect((await owner.client.get<Gift>(`/api/v1/gifts/${green!.id}`)).body.units.quantity).toBe(4)
    expect((await reserveOptions(giver, groupId, [{ option: red!, quantity: 1 }])).status).toBe(200)
    // 16.5: the group of a gift somebody holds is locked by default (before the option's own rule, 409)
    expect((await owner.client.patch(`/api/v1/gifts/${red!.id}`, { groupId: null })).status).toBe(423)
    const moved = await owner.client.patch<Gift>(`/api/v1/gifts/${green!.id}`, { groupId: null, quantity: 1 })
    expect(moved.status).toBe(200)
    expect(moved.body.group).toBeNull()
    const money = await owner.client.sendMultipart('POST', '/api/v1/gifts', { kind: 'money', amountMin: 0, amountMax: 5000, groupId, acknowledgedNoGuarantee: true })
    expect(money.status).toBe(422)
    const groups = await owner.client.get<ItemList<GiftGroupSummary>>('/api/v1/gift-groups')
    expect(groups.body.items.find(group => group.id === groupId)).toMatchObject({ quantity: 4, optionCount: 1 })
  })
})

describe('v15: the admin renames its own login', () => {
  it('needs the password, refuses a taken name, and signs in with the new one', async () => {
    const admin = await signInAdmin()
    const member = await createMember(admin)
    const renamed = createUniqueName('jefa')
    expect((await admin.put('/api/v1/admin/account/username', { newUsername: renamed, currentPassword: 'wrong' })).status).toBe(422)
    expect((await admin.put('/api/v1/admin/account/username', { newUsername: member.username, currentPassword: ADMIN.password })).status).toBe(422)
    try {
      expect((await admin.put('/api/v1/admin/account/username', { newUsername: renamed, currentPassword: ADMIN.password })).status).toBe(200)
      expect((await admin.get<{ username: string }>('/api/v1/admin/account')).body.username).toBe(renamed)
    }
    finally {
      await admin.put('/api/v1/admin/account/username', { newUsername: ADMIN.username, currentPassword: ADMIN.password })
    }
    expect((await signInAdmin()).constructor.name).toBe('TestClient')
  })
})

describe('v15: a currency change converts every amount', () => {
  it('prices, ranges, pledges, card amounts and the admin limits, there and back', async () => {
    const admin = await signInAdmin()
    const [owner, giver] = await Promise.all([createMember(admin), createMember(admin)])
    const item = await createGift(owner.client, { price: 15000 })
    const money = await createGift(owner.client, { kind: 'money', name: undefined, price: undefined, store: undefined, amountMin: 0, amountMax: 90000 })
    const card = await createGift(owner.client, { kind: 'giftcard', name: undefined, price: undefined, store: 'Librería', url: 'https://libreria.invalid/', amountMin: 10000, amountMax: 30000 })
    expect((await giver.client.put(`/api/v1/gifts/${money.id}/pledge`, { amount: 30000 })).status).toBe(200)
    expect((await giver.client.post(`/api/v1/gifts/${card.id}/reservation`, { amount: 20000 })).status).toBe(200)
    const limitsBefore = (await admin.get<{ amountLimits: Record<string, unknown> }>('/api/v1/settings')).body.amountLimits
    const convert = (currency: string, rate: number) => admin.post('/api/v1/admin/currency/apply', { currency, rate, source: 'test' })
    expect((await convert('USD', 0.001)).status).toBe(200)
    try {
      const read = (gift: Gift) => giver.client.get<Gift>(`/api/v1/gifts/${gift.id}`)
      expect((await read(item)).body.price).toBe(1500)
      expect((await read(money)).body.money).toMatchObject({ min: 0, max: 9000, myPledge: { amount: 3000 } })
      expect((await read(card)).body.giftCard).toMatchObject({ min: 1000, max: 3000 })
      expect((await read(card)).body.reservation).toMatchObject({ amount: 2000 })
      const limitsAfter = (await admin.get<{ amountLimits: Record<string, unknown> }>('/api/v1/settings')).body.amountLimits
      expect(limitsAfter).not.toEqual(limitsBefore)
    }
    finally {
      expect((await convert('CLP', 1000)).status).toBe(200)
    }
    expect((await giver.client.get<Gift>(`/api/v1/gifts/${item.id}`)).body.price).toBe(15000)
    expect((await admin.get<{ amountLimits: Record<string, unknown> }>('/api/v1/settings')).body.amountLimits).toEqual(limitsBefore)
  })
})
