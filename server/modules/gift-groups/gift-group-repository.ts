import type { QueryRunner } from '#server/core/database/connection'

/** A group of options (or a set, 16.8.0) as stored, with the units its givers hold (whole sets for a set). */
export interface GiftGroupRecord {
  id: string
  ownerId: string
  name: string
  /** 16.8.0: options to choose among, or a set given whole */
  kind: 'options' | 'set'
  quantity: number
  partialOk: boolean
  /** Units taken of every option together, and by the viewer (none without a viewer) */
  reservedTotal: number
  heldByViewer: number
  /** Options still offered (not withdrawn) */
  optionCount: number
}

function selectGroups(runner: QueryRunner, viewerId: string | null) {
  return runner`
    SELECT grp.id, grp.owner_id, grp.name, grp.kind, grp.quantity, grp.partial_ok,
           gift_group_taken(grp.id, NULL) AS reserved_total, gift_group_taken(grp.id, ${viewerId}::uuid) AS held_by_viewer,
           (SELECT count(*)::int FROM gifts option WHERE option.group_id = grp.id AND option.withdrawn_at IS NULL) AS option_count
      FROM gift_groups grp`
}

/** The owner's groups, for "add to a group" (newest first). */
export async function listOwnedGroups(runner: QueryRunner, ownerId: string): Promise<GiftGroupRecord[]> {
  return await runner<GiftGroupRecord[]>`${selectGroups(runner, null)} WHERE grp.owner_id = ${ownerId} ORDER BY grp.created_at DESC`
}

/** The group with its row locked until the transaction ends (always before any of its options). */
export async function findGroupForUpdate(runner: QueryRunner, groupId: string, viewerId: string | null): Promise<GiftGroupRecord | null> {
  await runner`SELECT 1 FROM gift_groups WHERE id = ${groupId} FOR UPDATE`
  const [row] = await runner<GiftGroupRecord[]>`${selectGroups(runner, viewerId)} WHERE grp.id = ${groupId}`
  return row ?? null
}

export interface NewGroup {
  id: string
  ownerId: string
  name: string
  kind: 'options' | 'set'
  quantity: number
  partialOk: boolean
}

export async function insertGroup(runner: QueryRunner, group: NewGroup): Promise<void> {
  await runner`
    INSERT INTO gift_groups (id, owner_id, name, kind, quantity, partial_ok)
    VALUES (${group.id}, ${group.ownerId}, ${group.name}, ${group.kind}, ${group.quantity}, ${group.partialOk})`
}

export async function updateGroupUnits(runner: QueryRunner, groupId: string, quantity: number, partialOk: boolean): Promise<void> {
  await runner`UPDATE gift_groups SET quantity = ${quantity}, partial_ok = ${partialOk} WHERE id = ${groupId}`
}

/** The ids of a group's options (any state), in their current order. */
export async function listGroupOptionIds(runner: QueryRunner, groupId: string): Promise<string[]> {
  const rows = await runner<{ id: string }[]>`
    SELECT id FROM gifts WHERE group_id = ${groupId} ORDER BY option_position ASC NULLS LAST, created_at ASC, id ASC`
  return rows.map(row => row.id)
}

/** The options' places in the order given (0, 1, 2…). */
export async function placeGroupOptions(runner: QueryRunner, groupId: string, order: readonly string[]): Promise<void> {
  await runner`
    UPDATE gifts SET option_position = (placed.position - 1)::integer
      FROM unnest(${order as string[]}::uuid[]) WITH ORDINALITY AS placed(id, position)
     WHERE gifts.id = placed.id AND gifts.group_id = ${groupId}`
}

export async function renameGroup(runner: QueryRunner, groupId: string, name: string): Promise<void> {
  await runner`UPDATE gift_groups SET name = ${name} WHERE id = ${groupId}`
}

/** The options of a group that the viewer holds units of (for releasing the whole group). */
export async function listHeldOptionIds(runner: QueryRunner, groupId: string, viewerId: string): Promise<string[]> {
  const rows = await runner<{ giftId: string }[]>`
    SELECT reservation.gift_id FROM gift_reservations reservation JOIN gifts option ON option.id = reservation.gift_id
     WHERE option.group_id = ${groupId} AND reservation.reserver_id = ${viewerId} ORDER BY reservation.gift_id`
  return rows.map(row => row.giftId)
}

/** Options that may be chosen: offered (not withdrawn or received), of an active owner. */
export async function listOfferedOptionIds(runner: QueryRunner, groupId: string): Promise<string[]> {
  const rows = await runner<{ id: string }[]>`
    SELECT option.id FROM gifts option JOIN account_details owner ON owner.id = option.owner_id AND owner.status = 'active'
     WHERE option.group_id = ${groupId} AND option.withdrawn_at IS NULL AND NOT option.received`
  return rows.map(row => row.id)
}
