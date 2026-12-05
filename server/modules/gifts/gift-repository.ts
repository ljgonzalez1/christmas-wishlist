import { TUNING } from '#shared/config/tuning'
import type { QueryRunner } from '#server/core/database/connection'
import type { GiftFields, GiftFilter, GiftPlace, GiftRecord } from './gift-types'

const MAX_LISTED_GIFTS = TUNING.serverModulesGiftsGiftRepository.MAX_LISTED_GIFTS

/**
 * `reservation` is the one that concerns the viewer (their own first, else the one whose split they share); `units`
 * sums every giver's units of this gift and `pool` those of every option of its group: an option's units in play
 * (quantity, partial_ok, reserved_total, held_by_viewer) are its group's. A set's units are whole sets (16.8.0:
 * gift_group_taken counts each giver's sets once, whatever elements they chose).
 */
function selectGifts(runner: QueryRunner, viewerId: string | null) {
  return runner`
    SELECT gift.id, gift.kind, gift.amount_min, gift.amount_max, gift.group_id, grp.name AS group_name, grp.kind AS group_kind,
           gift.part_id, part.label AS part_label, part.position AS part_position, part.pick_min AS part_pick_min, part.pick_max AS part_pick_max,
           gift.alternative_id, alternative.units AS alternative_units, alternative.position AS alternative_position, gift.recommendations_seen_at,
           CASE WHEN gift.group_id IS NULL THEN gift.quantity ELSE grp.quantity END AS quantity,
           COALESCE(grp.partial_ok, gift.partial_ok) AS partial_ok,
           CASE WHEN gift.group_id IS NULL THEN units.reserved_total ELSE pool.reserved_total END AS reserved_total,
           CASE WHEN gift.group_id IS NULL THEN units.held ELSE pool.held END AS held_by_viewer,
           units.reserved_total AS option_reserved_total, units.reserver_count,
           gift.owner_id, owner.public_id AS owner_public_id,
           owner.name AS owner_name, owner.nickname AS owner_nickname, gift.name, gift.price, gift.sale_price, gift.url, gift.store, gift.alt_url, gift.alt_store,
           gift.notes, gift.variant, gift.priority, gift.category_id, gift.secondhand_ok, gift.option_position, gift.photo_id, gift.received,
           COALESCE((SELECT array_agg(more.image_id ORDER BY more.position) FROM gift_photos more WHERE more.gift_id = gift.id), '{}') AS more_photo_ids,
           gift.withdrawn_at, gift.created_at, gift.updated_at, reservation.reserver_id, reservation.quantity AS reservation_quantity,
           reservation.amount AS reservation_amount, reservation.paid_amount AS reservation_paid_amount, reserver.public_id AS reserver_public_id,
           reserver.name AS reserver_name, reserver.nickname AS reserver_nickname, reservation.status AS reservation_status,
           reservation.note AS reservation_note, COALESCE(reservation.reveal_giver, false) AS reveal_giver, reservation.reserved_at,
           EXISTS (SELECT 1 FROM split_invitations share WHERE share.gift_id = gift.id AND share.invitee_user_id = ${viewerId}
                   AND share.status = 'accepted') AS viewer_is_contributor,
           (SELECT count(*)::int FROM money_pledges pledge WHERE pledge.gift_id = gift.id) AS pledge_count,
           my_pledge.amount AS viewer_pledge_amount, my_pledge.note AS viewer_pledge_note, my_pledge.updated_at AS viewer_pledged_at
      FROM gifts gift
      JOIN account_details owner ON owner.id = gift.owner_id AND owner.status = 'active' AND owner.role = 'user'
      LEFT JOIN gift_groups grp ON grp.id = gift.group_id
      LEFT JOIN gift_group_parts part ON part.id = gift.part_id
      LEFT JOIN gift_part_alternatives alternative ON alternative.id = gift.alternative_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(taken.quantity), 0)::int AS reserved_total, count(*)::int AS reserver_count,
               COALESCE(SUM(taken.quantity) FILTER (WHERE taken.reserver_id = ${viewerId}), 0)::int AS held
          FROM gift_reservations taken WHERE taken.gift_id = gift.id) units ON true
      LEFT JOIN LATERAL (
        SELECT gift_group_taken(gift.group_id, NULL) AS reserved_total, gift_group_taken(gift.group_id, ${viewerId}::uuid) AS held) pool
        ON gift.group_id IS NOT NULL
      LEFT JOIN LATERAL (
        SELECT mine.* FROM gift_reservations mine
         WHERE mine.gift_id = gift.id AND (mine.reserver_id = ${viewerId} OR EXISTS (
               SELECT 1 FROM split_invitations share WHERE share.gift_id = gift.id AND share.inviter_id = mine.reserver_id
                  AND share.invitee_user_id = ${viewerId} AND share.status = 'accepted'))
         ORDER BY (mine.reserver_id = ${viewerId}) DESC LIMIT 1) reservation ON true
      LEFT JOIN account_details reserver ON reserver.id = reservation.reserver_id
      LEFT JOIN money_pledges my_pledge ON my_pledge.gift_id = gift.id AND my_pledge.giver_id = ${viewerId}`
}

/**
 * Own gifts (not the ones withdrawn while claimed); other people's while not received — free or claimed by anyone
 * (claimed ones are listed apart) — and withdrawn ones only for whoever claimed, shares or pledged to them.
 */
function buildVisibilityFilter(runner: QueryRunner, viewerId: string, includeReceived: boolean) {
  return runner`(
    (gift.owner_id = ${viewerId} AND gift.withdrawn_at IS NULL AND (${includeReceived} OR gift.received = false))
    OR (gift.owner_id <> ${viewerId} AND gift.received = false AND (
      gift.withdrawn_at IS NULL OR reservation.reserver_id IS NOT NULL OR my_pledge.giver_id IS NOT NULL
    ))
  )`
}

function buildOrderClause(runner: QueryRunner, filter: GiftFilter) {
  if (filter.groupId) return runner`gift.option_position ASC NULLS LAST, gift.created_at ASC, gift.id ASC` // its owner's order (16.6.1)
  if (filter.sort === 'recent') return runner`gift.created_at DESC`
  if (filter.sort === 'price_asc') return runner`COALESCE(gift.price, gift.amount_max) ASC, gift.created_at DESC`
  if (filter.sort === 'price_desc') return runner`COALESCE(gift.price, gift.amount_max) DESC, gift.created_at DESC`
  // Most wanted first; among equally wanted, the ones that may be second-hand first (16.4)
  return runner`gift.priority DESC, gift.secondhand_ok DESC, gift.created_at DESC`
}

function escapeLikePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, character => `\\${character}`)}%`
}

function applyFilter(runner: QueryRunner, viewerId: string, filter: GiftFilter) {
  const search = filter.search ? escapeLikePattern(filter.search) : null
  return runner`
    ${filter.ownerId ? runner`AND gift.owner_id = ${filter.ownerId}` : runner``}
    ${filter.groupId ? runner`AND gift.group_id = ${filter.groupId}` : runner``}
    ${filter.onlyOwn ? runner`AND gift.owner_id = ${viewerId}` : runner``}
    ${filter.onlyOthers ? runner`AND gift.owner_id <> ${viewerId}` : runner``}
    ${filter.reservedByViewer
      ? runner`AND gift.owner_id <> ${viewerId} AND (reservation.reserver_id IS NOT NULL OR my_pledge.giver_id IS NOT NULL)`
      : runner``}
    ${filter.hideClaimedByOthers
      ? runner`AND (gift.owner_id = ${viewerId} OR (gift.kind = 'money' AND gift.group_id IS NULL) OR reservation.reserver_id IS NOT NULL
                OR (gift.group_id IS NULL AND units.reserved_total < gift.quantity)
                OR (gift.group_id IS NOT NULL AND (pool.reserved_total < grp.quantity OR pool.held > 0)))`
      : runner``}
    ${search
      ? runner`AND (gift.name ILIKE ${search} OR gift.store ILIKE ${search} OR gift.alt_store ILIKE ${search} OR gift.notes ILIKE ${search}
                          OR grp.name ILIKE ${search})`
      : runner``}
    ${filter.categoryId ? runner`AND gift.category_id = ${filter.categoryId}` : runner``}
    ${filter.maxPrice ? runner`AND (gift.price <= ${filter.maxPrice} OR gift.amount_min <= ${filter.maxPrice})` : runner``}`
}

export async function listVisibleGifts(runner: QueryRunner, viewerId: string, filter: GiftFilter): Promise<GiftRecord[]> {
  return await runner<GiftRecord[]>`
    ${selectGifts(runner, viewerId)}
    WHERE ${buildVisibilityFilter(runner, viewerId, filter.includeReceived)} ${applyFilter(runner, viewerId, filter)}
    ORDER BY ${buildOrderClause(runner, filter)} LIMIT ${MAX_LISTED_GIFTS}`
}

export async function findVisibleGift(runner: QueryRunner, viewerId: string, giftId: string): Promise<GiftRecord | null> {
  const [row] = await runner<GiftRecord[]>`${selectGifts(runner, viewerId)} WHERE gift.id = ${giftId} AND ${buildVisibilityFilter(runner, viewerId, true)}`
  return row ?? null
}

/** Any owner's gift (visibility is checked by the caller), with the viewer's reservation when one is given. */
export async function findGift(runner: QueryRunner, giftId: string, viewerId: string | null = null): Promise<GiftRecord | null> {
  const [row] = await runner<GiftRecord[]>`${selectGifts(runner, viewerId)} WHERE gift.id = ${giftId}`
  return row ?? null
}

/**
 * Locks the gift's row until the transaction ends (shares and reservations of one gift never interleave); an option's
 * group first, in the same order as the reservation guard, so givers of different options never deadlock.
 */
export async function lockGift(runner: QueryRunner, giftId: string): Promise<void> {
  await runner`SELECT 1 FROM gift_groups WHERE id = (SELECT group_id FROM gifts WHERE id = ${giftId}) FOR UPDATE`
  await runner`SELECT 1 FROM gifts WHERE id = ${giftId} FOR UPDATE`
}

/** Locks every gift the account owns or reserved, groups first (before it is blocked or deleted). */
export async function lockGiftsOfAccount(runner: QueryRunner, accountId: string): Promise<void> {
  await runner`
    SELECT grp.id FROM gift_groups grp
     WHERE grp.owner_id = ${accountId}
        OR EXISTS (SELECT 1 FROM gifts option JOIN gift_reservations reservation ON reservation.gift_id = option.id
                    WHERE option.group_id = grp.id AND reservation.reserver_id = ${accountId})
     ORDER BY grp.id FOR UPDATE`
  await runner`
    SELECT gift.id FROM gifts gift
     WHERE gift.owner_id = ${accountId}
        OR EXISTS (SELECT 1 FROM gift_reservations reservation WHERE reservation.gift_id = gift.id AND reservation.reserver_id = ${accountId})
        OR EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id AND pledge.giver_id = ${accountId})
     ORDER BY gift.id FOR UPDATE OF gift`
}

/** The gift with its row locked until the transaction ends (any owner; visibility is checked by the caller). */
export async function findGiftForUpdate(runner: QueryRunner, giftId: string, viewerId: string | null = null): Promise<GiftRecord | null> {
  await lockGift(runner, giftId)
  return await findGift(runner, giftId, viewerId)
}

/** Every gift row of a member (each option and each element of a pack): the list's technical ceiling. */
export async function countOwnedGifts(runner: QueryRunner, ownerId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`SELECT count(*)::int AS total FROM gifts WHERE owner_id = ${ownerId} AND withdrawn_at IS NULL`
  return row?.total ?? 0
}

/** 16.14.1: a member's gifts as people see them: a group of options or a combined gift counts once. */
export async function countOwnedWishes(runner: QueryRunner, ownerId: string): Promise<number> {
  const [row] = await runner<{ total: number }[]>`
    SELECT count(DISTINCT COALESCE(group_id, id))::int AS total FROM gifts WHERE owner_id = ${ownerId} AND withdrawn_at IS NULL`
  return row?.total ?? 0
}

/** A new gift's row: who owns it, what it is, its main photo and its place (16.13.1: named instead of positional). */
export interface NewGiftRow {
  giftId: string
  ownerId: string
  fields: GiftFields
  photoId: string | null
  place: GiftPlace
}

/** An option or a set's element (with a group; 16.8.0: and its part) keeps one unit of its own: its units are the group's. */
export async function insertGift(runner: QueryRunner, { giftId, ownerId, fields, photoId, place }: NewGiftRow): Promise<void> {
  const quantity = place.groupId ? 1 : fields.quantity
  const partialOk = place.groupId ? true : fields.partialOk
  await runner`
    INSERT INTO gifts (id, owner_id, group_id, part_id, alternative_id, kind, amount_min, amount_max, quantity, partial_ok, name, price, sale_price, url, store, alt_url,
                       alt_store, notes, variant, priority, category_id, secondhand_ok, received, photo_id)
    VALUES (${giftId}, ${ownerId}, ${place.groupId}, ${place.partId}, ${place.alternativeId}, ${fields.kind}, ${fields.amountMin}, ${fields.amountMax}, ${quantity}, ${partialOk}, ${fields.name},
            ${fields.price}, ${fields.salePrice}, ${fields.url}, ${fields.store}, ${fields.altUrl}, ${fields.altStore}, ${fields.notes}, ${fields.variant},
            ${fields.priority}, ${fields.categoryId}, ${fields.secondhandOk}, ${fields.received}, ${photoId})`
}

/** Saves the fields and the gift's place: its own units, or (an option, an element) one unit and the group's id (and part). */
export async function updateGift(runner: QueryRunner, giftId: string, fields: GiftFields, place: GiftPlace): Promise<void> {
  const groupId = place.groupId
  await runner`
    UPDATE gifts SET name = ${fields.name}, price = ${fields.price}, sale_price = ${fields.salePrice}, url = ${fields.url}, store = ${fields.store},
      alt_url = ${fields.altUrl}, alt_store = ${fields.altStore}, notes = ${fields.notes}, variant = ${fields.variant}, priority = ${fields.priority}, category_id = ${fields.categoryId},
      secondhand_ok = ${fields.secondhandOk}, received = ${fields.received}, amount_min = ${fields.amountMin}, amount_max = ${fields.amountMax},
      quantity = ${groupId ? 1 : fields.quantity}, partial_ok = ${groupId ? true : fields.partialOk}, group_id = ${groupId}, part_id = ${place.partId},
      alternative_id = ${place.alternativeId}
    WHERE id = ${giftId}`
}

export async function deleteGift(runner: QueryRunner, giftId: string): Promise<void> {
  await runner`DELETE FROM gifts WHERE id = ${giftId}`
}

/** Owned gift counts per member (the family list): a group of options counts once, available while it has units. */
export async function countGiftsByOwner(runner: QueryRunner, viewerId: string): Promise<Map<string, { total: number, available: number }>> {
  const rows = await runner<{ ownerId: string, total: number, available: number }[]>`
    SELECT entry.owner_id, count(*)::int AS total, count(*) FILTER (WHERE entry.is_available)::int AS available
      FROM (SELECT DISTINCT ON (COALESCE(gift.group_id, gift.id)) gift.owner_id, CASE
              WHEN gift.kind = 'money' AND gift.group_id IS NULL THEN NOT EXISTS (SELECT 1 FROM money_pledges pledge WHERE pledge.gift_id = gift.id AND pledge.giver_id = ${viewerId})
              WHEN gift.group_id IS NOT NULL THEN gift_group_taken(gift.group_id, NULL) < (SELECT quantity FROM gift_groups WHERE id = gift.group_id)
              ELSE (SELECT COALESCE(SUM(taken.quantity), 0) FROM gift_reservations taken WHERE taken.gift_id = gift.id) < gift.quantity END AS is_available
              FROM gifts gift
             WHERE gift.owner_id <> ${viewerId} AND NOT gift.received AND gift.withdrawn_at IS NULL) entry
     GROUP BY entry.owner_id`
  return new Map(rows.map(row => [row.ownerId, { total: row.total, available: row.available }]))
}

/** Hidden from the owner and everyone else; deleted by the database once nobody holds it (see gift_withdrawn_cleanup). */
export async function markGiftWithdrawn(runner: QueryRunner, giftId: string): Promise<void> {
  await runner`UPDATE gifts SET withdrawn_at = now() WHERE id = ${giftId} AND withdrawn_at IS NULL`
}
