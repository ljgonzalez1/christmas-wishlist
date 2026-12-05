import { afterAll, describe, expect, it } from 'vitest'
import type { Gift } from '../../shared/contracts/gift'
import { createGift, createMember, createUniqueName, database, signInAdmin, type MemberSession } from '../support/fixtures'

afterAll(() => database.end())

/** Money or a gift card, without a photo (they never have one), into the owner's pack. */
async function addToPack(owner: MemberSession, groupId: string, data: Record<string, unknown>) {
  return await owner.client.sendMultipart<Gift>('POST', '/api/v1/gifts', { priority: 2, acknowledgedNoGuarantee: true, groupId, ...data })
}

const MONEY = { kind: 'money', amountMin: 5000, amountMax: 20000 }
const CARD = { kind: 'giftcard', store: 'Librería', url: 'https://libreria.invalid/', amountMin: 10000, amountMax: 30000 }

describe('v16.14: a pack holds money (once per part) and gift cards, given whole for the amounts chosen', () => {
  it('builds the pack, refuses a second money in a part, and the giver gives it with an amount for each', async () => {
    const admin = await signInAdmin()
    const [owner, giver] = await Promise.all([createMember(admin), createMember(admin)])
    const easel = await createGift(owner.client, { name: 'Atril', newGroupName: `Kit ${createUniqueName('k')}`, newGroupKind: 'set', price: 20000 })
    const groupId = easel.group!.id
    expect(easel.group?.kind).toBe('set')
    const money = await addToPack(owner, groupId, MONEY)
    expect(money.status).toBe(201)
    expect(money.body.group?.id).toBe(groupId)
    // One money per part: the request also keeps one at the pack's top and one per group (its own screens)
    expect((await addToPack(owner, groupId, { ...MONEY, partId: money.body.part!.id })).status).toBe(422)
    const card = await addToPack(owner, groupId, CARD)
    expect(card.status).toBe(201)
    // Money inside a pack is given with the pack, never pledged alone
    expect((await giver.client.put(`/api/v1/gifts/${money.body.id}/pledge`, { amount: 10000 })).status).toBe(400)
    const claim = (amounts?: { giftId: string, amount: number }[]) => giver.client.post(`/api/v1/gift-groups/${groupId}/set-claim`, amounts ? { amounts } : {})
    expect((await claim()).status).toBe(422)
    expect((await claim([{ giftId: money.body.id, amount: 1000 }, { giftId: card.body.id, amount: 15000 }])).status).toBe(422)
    expect((await claim([{ giftId: money.body.id, amount: 10000 }, { giftId: card.body.id, amount: 15000 }])).status).toBe(200)
    const given = await giver.client.get<Gift>(`/api/v1/gifts/${card.body.id}`)
    expect(given.body.reservation).toMatchObject({ reservedByMe: true, quantity: 1, amount: 15000 })
    expect((await giver.client.get<Gift>(`/api/v1/gifts/${money.body.id}`)).body.reservation?.amount).toBe(10000)
    // Nothing joins a pack somebody gives: said plainly (it was an unexplained server error)
    const late = await owner.client.sendMultipart('POST', '/api/v1/gifts', { name: 'Pincel', price: 3000, store: 'Tienda', priority: 2, acknowledgedNoGuarantee: true, groupId })
    expect(late.status).toBe(409)
  })

  it('keeps money and gift cards out of groups of options', async () => {
    const admin = await signInAdmin()
    const owner = await createMember(admin)
    const option = await createGift(owner.client, { name: 'Gorro gris', newGroupName: `Gorro ${createUniqueName('g')}` })
    expect(option.group?.kind).toBe('options')
    expect((await addToPack(owner, option.group!.id, MONEY)).status).toBe(422)
    expect((await addToPack(owner, option.group!.id, CARD)).status).toBe(422)
    expect((await owner.client.sendMultipart('POST', '/api/v1/gifts', { ...MONEY, newGroupName: 'Dinero', newGroupKind: 'options', priority: 2, acknowledgedNoGuarantee: true })).status).toBe(422)
  })
})
