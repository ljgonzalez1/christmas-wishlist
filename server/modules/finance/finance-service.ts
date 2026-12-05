import { TUNING } from '#shared/config/tuning'
import type { CategoryTotal, FinanceEntry, FinanceSummary } from '#shared/contracts/spending'
import { totalByDay } from '#shared/domain/finance-totals'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { sanitizeText } from '#shared/text/sanitize-text'
import type { FinanceEntryCreate, FinanceEntryUpdate } from '#shared/validation/finance'
import { getDatabase } from '#server/core/database/connection'
import { NotFoundError, UnprocessableContentError, ValidationError } from '#server/core/errors/app-errors'
import { updateInitialBudget } from '../accounts/account-repository'
import type { Account, Viewer } from '../accounts/account-types'
import { findExtraGift } from '../extra-gifts/extra-gift-repository'
import { getSiteSettings } from '../settings/site-settings-service'
import { computeBudgetSummary } from './budget-service'
import {
  countFinanceEntries, deleteFinanceEntry, findFinanceEntry, insertFinanceEntry, isGiftPaidBy, listFinanceEntries, sumFinanceEntries, updateFinanceEntry,
  type FinanceEntryRecord,
} from './finance-repository'

/** A small personal ledger (the balance may go negative) plus the Christmas spend. */
const MAX_ENTRIES = TUNING.serverModulesFinanceFinanceService.MAX_ENTRIES
const DAYS_SHOWN = TUNING.serverModulesFinanceFinanceService.DAYS_SHOWN

function mapToFinanceEntry(record: FinanceEntryRecord): FinanceEntry {
  return {
    id: record.id,
    kind: record.kind,
    amount: record.amount,
    category: record.category ? sanitizeText(record.category) : null,
    note: record.note ? sanitizeText(record.note) : null,
    occurredOn: record.occurredOn,
    giftId: record.giftId,
    extraGiftId: record.extraGiftId,
    createdAt: record.createdAt.toISOString(),
  }
}

function totalExpensesByCategory(entries: FinanceEntry[]): CategoryTotal[] {
  const totals = new Map<string, number>()
  for (const entry of entries.filter(item => item.kind === 'expense')) {
    totals.set(entry.category ?? '', (totals.get(entry.category ?? '') ?? 0) + entry.amount)
  }
  return [...totals.entries()].map(([category, total]) => ({ category, total })).sort((left, right) => right.total - left.total)
}

/**
 * One number (16.6): the initial budget, plus incomes, minus expenses (those linked to a gift already count in the
 * Christmas spend: they are not counted twice), minus the Christmas spend = what is left (it may go negative).
 */
export async function getFinanceSummary(account: Account, viewer: Viewer): Promise<FinanceSummary> {
  const [records, totals, { accountRequiredFields }] = await Promise.all([
    listFinanceEntries(getDatabase(), account.id), sumFinanceEntries(getDatabase(), account.id), getSiteSettings(),
  ])
  const budget = await computeBudgetSummary(viewer, account.initialBudget, totals)
  const entries = records.map(mapToFinanceEntry)
  return {
    initialBudget: account.initialBudget,
    isInitialBudgetRequired: accountRequiredFields.initialBudget,
    income: totals.income,
    expenses: totals.expenses,
    giftSpend: budget.spent,
    balance: (budget.budget ?? 0) - budget.spent,
    entries,
    daily: totalByDay(entries, DAYS_SHOWN),
    byCategory: totalExpensesByCategory(entries),
    budget,
  }
}

export async function getFinanceEntry(ownerId: string, entryId: string): Promise<FinanceEntry> {
  const record = await findFinanceEntry(getDatabase(), ownerId, entryId)
  if (!record) throw new NotFoundError('errors.financeNotFound')
  return mapToFinanceEntry(record)
}

/** A link must point at a gift the member pays for, or at one of their extra gifts. */
async function assertLinksOwned(ownerId: string, input: FinanceEntryCreate): Promise<void> {
  const database = getDatabase()
  if (input.giftId && !(await isGiftPaidBy(database, input.giftId, ownerId))) {
    throw new ValidationError({ giftId: createDeferredMessage('errors.financeNotFound') })
  }
  if (input.extraGiftId && !(await findExtraGift(database, ownerId, input.extraGiftId))) {
    throw new ValidationError({ extraGiftId: createDeferredMessage('errors.financeNotFound') })
  }
}

export async function addFinanceEntry(ownerId: string, entryId: string, input: FinanceEntryCreate): Promise<void> {
  await assertLinksOwned(ownerId, input)
  if (await countFinanceEntries(getDatabase(), ownerId) >= MAX_ENTRIES) throw new UnprocessableContentError('errors.financeLimit')
  await insertFinanceEntry(getDatabase(), entryId, ownerId, {
    kind: input.kind, amount: input.amount, category: input.category ?? null, note: input.note ?? null, occurredOn: input.occurredOn ?? null,
  }, { giftId: input.giftId ?? null, extraGiftId: input.extraGiftId ?? null })
}

export async function changeFinanceEntry(ownerId: string, entryId: string, changes: FinanceEntryUpdate): Promise<void> {
  const current = await findFinanceEntry(getDatabase(), ownerId, entryId)
  if (!current) throw new NotFoundError('errors.financeNotFound')
  await updateFinanceEntry(getDatabase(), entryId, {
    kind: changes.kind ?? current.kind,
    amount: changes.amount ?? current.amount,
    category: 'category' in changes ? changes.category ?? null : current.category,
    note: 'note' in changes ? changes.note ?? null : current.note,
    occurredOn: changes.occurredOn ?? current.occurredOn,
  })
}

export async function removeFinanceEntry(ownerId: string, entryId: string): Promise<void> {
  await getFinanceEntry(ownerId, entryId)
  await deleteFinanceEntry(getDatabase(), ownerId, entryId)
}

/** The initial budget can always change; it can only be removed while the admin does not require it. */
export async function changeInitialBudget(ownerId: string, initialBudget: number | null): Promise<void> {
  if (initialBudget === null && (await getSiteSettings()).accountRequiredFields.initialBudget) {
    throw new ValidationError({ initialBudget: createDeferredMessage('validation.required') })
  }
  await updateInitialBudget(getDatabase(), ownerId, initialBudget)
}
