import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import type { MoneyPledgeInput } from '#shared/validation/gift'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { findGiftForUpdate } from '../gifts/gift-repository'
import { assertReleaseAllowed } from '../settings/release-rule'
import type { GiftRecord } from '../gifts/gift-types'
import { deletePledge, findPledge, savePledge } from './money-pledge-repository'

/** "deleted" when the owner had withdrawn the gift: this pledge was the last thing keeping it. */
export type PledgeReleaseOutcome = 'released' | 'deleted'

function assertMoneyGift(gift: GiftRecord | null, giverId: string): asserts gift is GiftRecord {
  if (!gift) throw new NotFoundError('errors.giftNotFound')
  if (gift.ownerId === giverId) throw new BadRequestError('errors.ownGift')
  if (gift.kind !== 'money' || gift.amountMin === null || gift.amountMax === null) throw new BadRequestError('errors.notMoneyGift')
  // 16.14.0: the money of a pack is given with the pack (for an amount), never pledged on its own
  if (gift.groupKind === 'set') throw new BadRequestError('errors.setWhole')
}

/** Never under the minimum asked; above the maximum is allowed (the page asked the giver to confirm it). */
function assertWithinRange(gift: GiftRecord, amount: number): void {
  if (amount < gift.amountMin!) {
    throw new ValidationError({ amount: createDeferredMessage('validation.pledgeRange') })
  }
}

/**
 * Gives (or changes) the viewer's part of a money gift. Each giver has their own pledge: nobody else's range or
 * amount changes, and the request stays on the list for everybody.
 */
export async function commitPledge(giverId: string, giftId: string, input: MoneyPledgeInput, actor: AuditActor): Promise<void> {
  await getDatabase().begin(async (transaction) => {
    const gift = await findGiftForUpdate(transaction, giftId)
    assertMoneyGift(gift, giverId)
    const existing = await findPledge(transaction, giftId, giverId)
    if (!existing && (gift.withdrawnAt || gift.received)) throw new ConflictError('errors.giftUnavailable')
    assertWithinRange(gift, input.amount)
    await savePledge(transaction, { giftId, giverId, amount: input.amount, note: input.note ?? null })
  })
  await recordAudit(actor, 'gift_pledged', { type: 'gift', id: giftId })
}

/** Removes only the viewer's pledge (the amounts of other givers never change). */
export async function releasePledge(giverId: string, giftId: string, actor: AuditActor): Promise<PledgeReleaseOutcome> {
  await assertReleaseAllowed()
  const outcome = await getDatabase().begin(async (transaction): Promise<PledgeReleaseOutcome> => {
    const gift = await findGiftForUpdate(transaction, giftId)
    if (!gift || !await findPledge(transaction, giftId, giverId)) throw new NotFoundError('errors.notPledged')
    await deletePledge(transaction, giftId, giverId)
    return gift.withdrawnAt ? 'deleted' : 'released'
  })
  await recordAudit(actor, 'gift_pledge_released', { type: 'gift', id: giftId })
  return outcome
}
