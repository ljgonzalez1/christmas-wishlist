import type { QueryRunner } from '#server/core/database/connection'

/** How many claimed things a season rollover took as given. */
export interface DiscardedGifts {
  claimedGifts: number
  moneyGifts: number
  extraGifts: number
}

const LAST_ROLLOVER_KEY = 'season_rollover_year'

export async function readLastRolloverYear(runner: QueryRunner): Promise<number | null> {
  const [row] = await runner<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${LAST_ROLLOVER_KEY}`
  return typeof row?.value === 'number' ? row.value : null
}

export async function saveLastRolloverYear(runner: QueryRunner, year: number): Promise<void> {
  await runner`
    INSERT INTO settings (key, value) VALUES (${LAST_ROLLOVER_KEY}, ${runner.json(year)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`
}

/**
 * Claimed gifts are taken as given: items with every unit reserved (or shared), groups of options with every unit
 * taken (all their options go, the ones nobody chose too), money gifts with at least one pledge (with their pledges)
 * and extra gifts past the idea stage disappear for both sides; an item or a group with units still free keeps only
 * those (and every option). Photos of what disappears are released for clean-up.
 */
export async function discardGivenGifts(runner: QueryRunner): Promise<DiscardedGifts> {
  await runner`
    UPDATE images SET in_use = false
     WHERE id IN (SELECT gift.photo_id FROM gifts gift
                   WHERE gift.photo_id IS NOT NULL
                     AND ((gift.group_id IS NULL AND (SELECT COALESCE(SUM(reservation.quantity), 0) FROM gift_reservations reservation
                                                       WHERE reservation.gift_id = gift.id) >= gift.quantity)
                          OR gift.group_id IN (${selectFullGroups(runner)})
                          OR EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id))
                  UNION
                  SELECT extra.photo_id FROM extra_gifts extra WHERE extra.photo_id IS NOT NULL AND extra.status <> 'idea')`
  const partial = await runner<{ id: string, taken: number }[]>`
    SELECT gift.id, SUM(reservation.quantity)::int AS taken FROM gifts gift JOIN gift_reservations reservation ON reservation.gift_id = gift.id
     WHERE gift.group_id IS NULL GROUP BY gift.id HAVING SUM(reservation.quantity) < gift.quantity`
  const ids = partial.map(row => row.id)
  await runner`DELETE FROM gift_reservations WHERE gift_id = ANY(${ids}::uuid[])`
  await runner`
    UPDATE gifts gift SET quantity = gift.quantity - part.taken
      FROM unnest(${ids}::uuid[], ${partial.map(row => row.taken)}::int[]) AS part(id, taken) WHERE gift.id = part.id`
  const partialGroups = await keepFreeGroupUnits(runner)
  const claimed = await runner`
    DELETE FROM gifts gift
     WHERE EXISTS (SELECT 1 FROM gift_reservations reservation WHERE reservation.gift_id = gift.id)
        OR gift.group_id IN (SELECT option.group_id FROM gifts option JOIN gift_reservations reservation ON reservation.gift_id = option.id)`
  const money = await runner`DELETE FROM gifts gift WHERE gift.kind = 'money' AND EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id)`
  const extras = await runner`DELETE FROM extra_gifts WHERE status <> 'idea'`
  return { claimedGifts: claimed.count + partial.length + partialGroups, moneyGifts: money.count, extraGifts: extras.count }
}

/** Groups whose units are all taken (by any of their options; a set's in whole sets, 16.8.0). */
function selectFullGroups(runner: QueryRunner) {
  return runner`SELECT grp.id FROM gift_groups grp WHERE grp.quantity <= gift_group_taken(grp.id, NULL)`
}

/** A group with units still free keeps those and every option; what was taken is given. Returns how many. */
async function keepFreeGroupUnits(runner: QueryRunner): Promise<number> {
  const groups = await runner<{ id: string, taken: number }[]>`
    SELECT taken.id, taken.units AS taken
      FROM (SELECT grp.id, grp.quantity, gift_group_taken(grp.id, NULL) AS units FROM gift_groups grp) taken
     WHERE taken.units > 0 AND taken.units < taken.quantity`
  const ids = groups.map(row => row.id)
  await runner`DELETE FROM gift_reservations WHERE gift_id IN (SELECT id FROM gifts WHERE group_id = ANY(${ids}::uuid[]))`
  await runner`
    UPDATE gift_groups grp SET quantity = grp.quantity - part.taken
      FROM unnest(${ids}::uuid[], ${groups.map(row => row.taken)}::int[]) AS part(id, taken) WHERE grp.id = part.id`
  return groups.length
}
