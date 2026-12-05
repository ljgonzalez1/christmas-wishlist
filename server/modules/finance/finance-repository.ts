import { TUNING } from '#shared/config/tuning'
import type { FinanceEntryKind } from '#shared/contracts/spending'
import type { QueryRunner } from '#server/core/database/connection'

export interface FinanceEntryFields {
  kind: FinanceEntryKind
  amount: number
  category: string | null
  note: string | null
  /** YYYY-MM-DD; null = today */
  occurredOn: string | null
}

export interface FinanceEntryRecord extends FinanceEntryFields {
  id: string
  occurredOn: string
  giftId: string | null
  extraGiftId: string | null
  createdAt: Date
}

export interface FinanceLinks {
  giftId: string | null
  extraGiftId: string | null
}

const MAX_LISTED = TUNING.serverModulesFinanceFinanceRepository.MAX_LISTED

export async function listFinanceEntries(runner: QueryRunner, ownerId: string): Promise<FinanceEntryRecord[]> {
  return await runner<FinanceEntryRecord[]>`
    SELECT id, kind, amount, category, note, to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, gift_id, extra_gift_id, created_at
      FROM finance_entries WHERE user_id = ${ownerId} ORDER BY occurred_on DESC, created_at DESC LIMIT ${MAX_LISTED}`
}

/** Every entry of the member summed: incomes, and the expenses not linked to a gift (those are in the gift spend). */
export async function sumFinanceEntries(runner: QueryRunner, ownerId: string): Promise<{ income: number, otherExpenses: number, expenses: number }> {
  const [row] = await runner<{ income: number, otherExpenses: number, expenses: number }[]>`
    SELECT COALESCE(SUM(amount) FILTER (WHERE kind = 'income'), 0)::bigint AS income,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'expense' AND gift_id IS NULL AND extra_gift_id IS NULL), 0)::bigint AS other_expenses,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0)::bigint AS expenses
      FROM finance_entries WHERE user_id = ${ownerId}`
  return { income: Number(row?.income ?? 0), otherExpenses: Number(row?.otherExpenses ?? 0), expenses: Number(row?.expenses ?? 0) }
}

export async function findFinanceEntry(runner: QueryRunner, ownerId: string, entryId: string): Promise<FinanceEntryRecord | null> {
  const [row] = await runner<FinanceEntryRecord[]>`
    SELECT id, kind, amount, category, note, to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, gift_id, extra_gift_id, created_at
      FROM finance_entries WHERE id = ${entryId} AND user_id = ${ownerId}`
  return row ?? null
}

export async function countFinanceEntries(runner: QueryRunner, ownerId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`SELECT count(*)::int AS total FROM finance_entries WHERE user_id = ${ownerId}`
  return row?.total ?? 0
}

/** A gift the member reserved or shares (an expense may point at it). */
export async function isGiftPaidBy(runner: QueryRunner, giftId: string, userId: string): Promise<boolean> {
  const [row] = await runner<{ paid: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM gift_reservations reservation WHERE reservation.gift_id = ${giftId} AND reservation.reserver_id = ${userId}
      UNION ALL
      SELECT 1 FROM split_invitations share WHERE share.gift_id = ${giftId} AND share.invitee_user_id = ${userId} AND share.status = 'accepted'
    ) AS paid`
  return row?.paid ?? false
}

export async function insertFinanceEntry(runner: QueryRunner, entryId: string, ownerId: string, fields: FinanceEntryFields, links: FinanceLinks): Promise<void> {
  await runner`
    INSERT INTO finance_entries (id, user_id, kind, amount, category, note, occurred_on, gift_id, extra_gift_id)
    VALUES (${entryId}, ${ownerId}, ${fields.kind}, ${fields.amount}, ${fields.category}, ${fields.note},
            COALESCE(${fields.occurredOn}::date, CURRENT_DATE), ${links.giftId}, ${links.extraGiftId})`
}

export async function updateFinanceEntry(runner: QueryRunner, entryId: string, fields: FinanceEntryFields): Promise<void> {
  await runner`
    UPDATE finance_entries SET kind = ${fields.kind}, amount = ${fields.amount}, category = ${fields.category}, note = ${fields.note},
      occurred_on = COALESCE(${fields.occurredOn}::date, occurred_on)
    WHERE id = ${entryId}`
}

export async function deleteFinanceEntry(runner: QueryRunner, ownerId: string, entryId: string): Promise<void> {
  await runner`DELETE FROM finance_entries WHERE id = ${entryId} AND user_id = ${ownerId}`
}

export async function rescaleFinanceAmounts(runner: QueryRunner, factor: number, maximum: number): Promise<void> {
  await runner`UPDATE finance_entries SET amount = GREATEST(1, LEAST(${maximum}, ROUND(amount::numeric * ${factor}::numeric)))::bigint`
}
