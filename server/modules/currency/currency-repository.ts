import type { CurrencyCode } from '#shared/i18n/currencies'
import type { QueryRunner } from '#server/core/database/connection'

export interface CurrencyChangeRow {
  id: string
  fromCode: string
  toCode: string
  rate: string
  source: string | null
  converted: number
  createdAt: Date
}

export interface NewCurrencyChange {
  from: CurrencyCode
  to: CurrencyCode
  rate: number
  source: string | null
  converted: number
  actorId: string | null
}

/** Two simultaneous changes must never convert twice. */
export async function lockCurrencyChanges(runner: QueryRunner): Promise<void> {
  await runner`SELECT pg_advisory_xact_lock(hashtext('lista-navidena-currency'))`
}

/**
 * Blocks every write to the tables holding amounts until the conversion commits (reads still work), so no amount is
 * written in the old currency between the conversion's reads and its commit. Gives up after a few seconds instead of
 * waiting behind a long transaction.
 */
export async function lockAmountTables(runner: QueryRunner): Promise<void> {
  await runner`SET LOCAL lock_timeout = '10s'`
  await runner`LOCK TABLE gifts, money_pledges, gift_reservations, held_reservations, extra_gifts, user_settings, finance_entries IN SHARE ROW EXCLUSIVE MODE`
}

/** The currency as stored (null = never changed: the .env default applies), read inside the conversion's lock. */
export async function readStoredCurrency(runner: QueryRunner): Promise<string | null> {
  const [row] = await runner<{ value: unknown }[]>`SELECT value FROM settings WHERE key = 'currency'`
  return typeof row?.value === 'string' ? row.value : null
}

export async function countStoredAmounts(runner: QueryRunner): Promise<number> {
  const [row] = await runner<{ total: number }[]>`
    SELECT ((SELECT count(*) FROM gifts WHERE price IS NOT NULL OR amount_max IS NOT NULL)
          + (SELECT count(*) FROM money_pledges) + (SELECT count(*) FROM gift_reservations WHERE amount IS NOT NULL)
          + (SELECT count(*) FROM extra_gifts WHERE price > 0)
          + (SELECT count(*) FROM user_settings WHERE initial_budget IS NOT NULL OR gift_budget IS NOT NULL OR starting_balance <> 0)
          + (SELECT count(*) FROM finance_entries))::int AS total`
  return row?.total ?? 0
}

export async function insertCurrencyChange(runner: QueryRunner, change: NewCurrencyChange): Promise<void> {
  await runner`
    INSERT INTO currency_changes (from_code, to_code, rate, source, converted, actor_id)
    VALUES (${change.from}, ${change.to}, ${String(change.rate)}, ${change.source}, ${change.converted}, ${change.actorId})`
}

export async function listCurrencyChanges(runner: QueryRunner, limit: number): Promise<CurrencyChangeRow[]> {
  return await runner<CurrencyChangeRow[]>`
    SELECT id::text AS id, from_code, to_code, rate::text AS rate, source, converted, created_at
      FROM currency_changes ORDER BY created_at DESC LIMIT ${limit}`
}
