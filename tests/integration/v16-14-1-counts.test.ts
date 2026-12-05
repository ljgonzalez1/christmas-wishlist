import { afterAll, describe, expect, it } from 'vitest'
import type { AdminAccountView } from '../../shared/contracts/admin'
import type { FamilyMember } from '../../shared/contracts/account'
import type { Gift } from '../../shared/contracts/gift'
import type { ReminderStatus } from '../../shared/contracts/reminders'
import { createGift, createMember, createUniqueName, database, signInAdmin, type MemberSession } from '../support/fixtures'

afterAll(() => database.end())

const MONEY = { kind: 'money', amountMin: 5000, amountMax: 20000, priority: 2, acknowledgedNoGuarantee: true }

/** Money or a gift card, without a photo (they never have one). */
async function addAmountGift(owner: MemberSession, data: Record<string, unknown>): Promise<Gift> {
  const response = await owner.client.sendMultipart<Gift>('POST', '/api/v1/gifts', { ...MONEY, ...data })
  expect(response.status).toBe(201)
  return response.body
}

describe('v16.14.1: a group of options or a pack is one gift wherever gifts are counted', () => {
  it('3 options, a pack of 3, an item and money count 4; another pack makes 5', async () => {
    const admin = await signInAdmin()
    const [owner, viewer] = await Promise.all([createMember(admin), createMember(admin)])
    const hat = await createGift(owner.client, { name: 'Gorro gris', newGroupName: `Gorro ${createUniqueName('g')}` })
    for (const name of ['Gorro azul', 'Gorro rojo']) await createGift(owner.client, { name, groupId: hat.group!.id })
    const easel = await createGift(owner.client, { name: 'Atril', newGroupName: `Kit ${createUniqueName('k')}`, newGroupKind: 'set' })
    await createGift(owner.client, { name: 'Pinceles', groupId: easel.group!.id })
    await addAmountGift(owner, { groupId: easel.group!.id, kind: 'giftcard', store: 'Librería', url: 'https://libreria.invalid/', amountMin: 10000, amountMax: 30000 })
    await createGift(owner.client, { name: 'Bufanda' })
    await addAmountGift(owner, {})

    const count = async () => ({
      reminders: (await owner.client.get<ReminderStatus>('/api/v1/me/reminders')).body.optionCount,
      family: (await viewer.client.get<{ items: FamilyMember[] }>('/api/v1/members')).body.items.find(member => member.publicId === owner.account.publicId)?.giftCount,
      adminList: (await admin.get<{ items: AdminAccountView[] }>('/api/v1/admin/users?status=all')).body.items.find(member => member.id === owner.account.id)?.giftCount,
      adminView: (await admin.get<AdminAccountView>(`/api/v1/admin/users/${owner.account.id}`)).body.giftCount,
    })
    expect(await count()).toEqual({ reminders: 4, family: 4, adminList: 4, adminView: 4 })

    const second = await createGift(owner.client, { name: 'Libro', newGroupName: `Lectura ${createUniqueName('l')}`, newGroupKind: 'set' })
    for (const name of ['Marcador', 'Lámpara']) await createGift(owner.client, { name, groupId: second.group!.id })
    expect(await count()).toEqual({ reminders: 5, family: 5, adminList: 5, adminView: 5 })
  })
})
