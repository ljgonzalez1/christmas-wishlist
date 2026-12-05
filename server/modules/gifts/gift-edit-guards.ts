import { canEditGiftPhotos, findLockedGiftChanges, readChangeRule, readEditRule, type GiftEditRules } from '#shared/domain/gift-edit-rules'
import type { QueryRunner } from '#server/core/database/connection'
import { ConflictError, LockedError } from '#server/core/errors/app-errors'
import { findLowestCommittedAmount } from '../money/money-pledge-repository'
import { isGiftHeld } from './gift-kind-rules'
import type { GiftRecord } from './gift-types'

/**
 * What the owner may change of a saved gift, as the admin set it per kind and field (16.5): a field fixed since it was
 * saved, or locked once somebody reserved the gift, refuses any new value (an unchanged one passes).
 */
export function assertGiftChangeAllowed(gift: GiftRecord, changes: Readonly<Record<string, unknown>>, rules: GiftEditRules): void {
  const locked = findLockedGiftChanges(gift as unknown as Record<string, unknown>, changes, rules, gift.kind, isGiftHeld(gift))
  if (!locked.length) return
  const isFixed = locked.some(key => readChangeRule(rules, gift.kind, key) === 'never')
  throw new LockedError(isFixed ? 'errors.giftFieldFixed' : 'errors.giftClaimedLocked', { fields: locked.join(', ') })
}

/** Whether the item's photos may change now (also right after it was created: see canEditGiftPhotos). */
export function arePhotosChangeable(gift: GiftRecord, rules: GiftEditRules, now: number = Date.now()): boolean {
  return canEditGiftPhotos(rules, isGiftHeld(gift), now - gift.createdAt.getTime())
}

export function assertPhotosChangeable(gift: GiftRecord, rules: GiftEditRules): void {
  if (arePhotosChangeable(gift, rules)) return
  const isFixed = readEditRule(rules, 'item', 'photos') === 'never'
  throw new LockedError(isFixed ? 'errors.giftFieldFixed' : 'errors.giftClaimedLocked', { fields: 'photo' })
}

/**
 * Amounts the admin lets change after somebody gave: the minimum never rises over what a giver already promised (a
 * pledge, the amount of a claimed gift card). It may go down, and the maximum may change freely.
 */
export async function assertCommittedAmountsKept(runner: QueryRunner, gift: GiftRecord, amountMin: number | null): Promise<void> {
  if (!isGiftHeld(gift) || amountMin === null || gift.amountMin === null || amountMin <= gift.amountMin) return
  const lowest = await findLowestCommittedAmount(runner, gift.id)
  if (lowest !== null && amountMin > lowest) throw new ConflictError('errors.amountMinKept')
}
