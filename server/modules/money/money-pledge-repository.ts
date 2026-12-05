import type { QueryRunner } from '#server/core/database/connection'

/** One giver's part of a money gift. */
export interface PledgeRecord {
  giftId: string
  giverId: string
  amount: number
  note: string | null
}

export async function findPledge(runner: QueryRunner, giftId: string, giverId: string): Promise<PledgeRecord | null> {
  const [row] = await runner<PledgeRecord[]>`
    SELECT gift_id, giver_id, amount, note FROM money_pledges WHERE gift_id = ${giftId} AND giver_id = ${giverId}`
  return row ?? null
}

/** Creates the giver's pledge or changes its amount and note (never someone else's). */
export async function savePledge(runner: QueryRunner, pledge: PledgeRecord): Promise<void> {
  await runner`
    INSERT INTO money_pledges (gift_id, giver_id, amount, note)
    VALUES (${pledge.giftId}, ${pledge.giverId}, ${pledge.amount}, ${pledge.note})
    ON CONFLICT (gift_id, giver_id) DO UPDATE SET amount = EXCLUDED.amount, note = EXCLUDED.note`
}

/** Removes only this giver's pledge; a withdrawn gift goes away with its last one (see money_withdrawn_cleanup). */
export async function deletePledge(runner: QueryRunner, giftId: string, giverId: string): Promise<void> {
  await runner`DELETE FROM money_pledges WHERE gift_id = ${giftId} AND giver_id = ${giverId}`
}

/** The smallest amount somebody already promised for the gift (pledges of money, a claimed gift card's amount). */
export async function findLowestCommittedAmount(runner: QueryRunner, giftId: string): Promise<number | null> {
  const [row] = await runner<{ lowest: number | null }[]>`
    SELECT MIN(committed.amount) AS lowest FROM (
      SELECT amount FROM money_pledges WHERE gift_id = ${giftId}
      UNION ALL
      SELECT amount FROM gift_reservations WHERE gift_id = ${giftId} AND amount IS NOT NULL
    ) AS committed`
  return row?.lowest ?? null
}

/** Pledges under a new minimum are raised to it; one above the maximum stays (a giver may give more on purpose). */
export async function clampPledges(runner: QueryRunner, giftId: string, minimum: number): Promise<void> {
  await runner`UPDATE money_pledges SET amount = ${minimum} WHERE gift_id = ${giftId} AND amount < ${minimum}`
}
