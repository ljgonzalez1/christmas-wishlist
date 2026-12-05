import type { Gift } from '#shared/contracts/gift'
import { computeOwnShare } from '#shared/domain/gift-share'
import type { BudgetSummary, SpendByPerson, SpendByStage } from '#shared/contracts/spending'
import type { ExtraGiftStatus, ReservationStatus } from '#shared/constants/statuses'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase } from '#server/core/database/connection'
import type { Viewer } from '../accounts/account-types'
import { getDisplayName } from '../accounts/account-names'
import { listExtraGifts, type ExtraGiftRecord } from '../extra-gifts/extra-gift-repository'
import { listGiftsForViewer } from '../gifts/gift-queries'
import { DEFAULT_GIFT_FILTER } from '../gifts/gift-types'
import { combineBudget, type LedgerTotals } from '#shared/domain/finance-totals'
import { sumFinanceEntries } from './finance-repository'

const STAGE_BY_STATUS: Record<ReservationStatus | ExtraGiftStatus, keyof SpendByStage> = {
  reserved: 'planned', idea: 'planned', purchased: 'purchased', wrapped: 'wrapped', delivered: 'delivered',
}

class SpendingTally {
  readonly byPerson = new Map<string, SpendByPerson>()
  readonly byStage: SpendByStage = { planned: 0, purchased: 0, wrapped: 0, delivered: 0 }
  /** Lower-cased member names, so extra gifts for a member are grouped with that member's gifts */
  readonly memberKeys = new Map<string, string>()

  addReserved(gift: Gift, amount: number): void {
    const key = `u:${gift.ownerId}`
    this.memberKeys.set(gift.ownerName.toLowerCase(), key)
    this.addToPerson(key, gift.ownerName, gift.ownerPublicId, amount, 'reserved')
    this.byStage[STAGE_BY_STATUS[gift.reservation?.status ?? 'reserved']] += amount
  }

  /** A member's extra gifts join that member's row; anyone else's are grouped by name. */
  addExtra(extra: ExtraGiftRecord): void {
    const name = extra.recipientPublicId
      ? getDisplayName({ publicId: extra.recipientPublicId, name: extra.recipientAccountName, nickname: extra.recipientNickname })
      : sanitizeText(extra.recipient)
    const key = extra.recipientUserId && extra.recipientPublicId ? `u:${extra.recipientUserId}` : this.memberKeys.get(name.toLowerCase()) ?? `x:${name.toLowerCase()}`
    this.addToPerson(key, name, extra.recipientPublicId, extra.price, 'extras')
    this.byStage[STAGE_BY_STATUS[extra.status]] += extra.price
  }

  private addToPerson(key: string, name: string, publicId: string | null, amount: number, column: 'reserved' | 'extras'): void {
    const row = this.byPerson.get(key) ?? { key, name, publicId, reserved: 0, extras: 0, total: 0, count: 0 }
    row[column] += amount
    row.total += amount
    row.count++
    this.byPerson.set(key, row)
  }
}

/** What the member spends on Christmas against their budget. */
export async function computeBudgetSummary(viewer: Viewer, initialBudget: number | null, ledger?: LedgerTotals): Promise<BudgetSummary> {
  const [reserved, extras, totals] = await Promise.all([
    listGiftsForViewer(viewer, { ...DEFAULT_GIFT_FILTER, reservedByViewer: true }),
    listExtraGifts(getDatabase(), viewer.userId),
    ledger ?? sumFinanceEntries(getDatabase(), viewer.userId),
  ])
  const tally = new SpendingTally()
  for (const gift of reserved) tally.addReserved(gift, computeOwnShare(gift))
  for (const extra of extras) tally.addExtra(extra)
  const reservedTotal = reserved.reduce((sum, gift) => sum + computeOwnShare(gift), 0)
  const extrasTotal = extras.reduce((sum, extra) => sum + extra.price, 0)
  const spent = reservedTotal + extrasTotal
  const budget = combineBudget(initialBudget, totals)
  return {
    budget,
    initialBudget,
    income: totals.income,
    otherExpenses: totals.otherExpenses,
    reservedTotal,
    extrasTotal,
    spent,
    remaining: budget === null ? null : budget - spent,
    byPerson: [...tally.byPerson.values()].sort((left, right) => right.total - left.total || left.name.localeCompare(right.name)),
    byStage: tally.byStage,
  }
}
