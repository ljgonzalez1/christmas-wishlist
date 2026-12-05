import type { GiftKind } from '#shared/constants/statuses'
import type { QueryRunner } from '#server/core/database/connection'

/**
 * The parts of a set (16.8.0), their alternatives (16.9.0) and their elements. A part with one alternative is always
 * included; a part with several is a choice where whoever gives picks between pick_min and pick_max of them. An
 * alternative takes its units of one element, or shares them among several.
 */
export interface GiftPartRecord {
  id: string
  groupId: string
  position: number
  label: string | null
  pickMin: number
  pickMax: number
}

export interface GiftAlternativeRecord {
  id: string
  partId: string
  position: number
  units: number
}

export interface SetElementRecord {
  id: string
  /** 16.14.0: a pack may hold money and gift cards too (given for an amount inside their range) */
  kind: GiftKind
  amountMin: number | null
  amountMax: number | null
  partId: string | null
  alternativeId: string | null
  name: string | null
  /** May be chosen now: not withdrawn nor received, of an active owner */
  isOffered: boolean
}

export async function listGroupParts(runner: QueryRunner, groupId: string): Promise<GiftPartRecord[]> {
  return await runner<GiftPartRecord[]>`
    SELECT id, group_id, position, label, pick_min, pick_max FROM gift_group_parts WHERE group_id = ${groupId} ORDER BY position, created_at, id`
}

/** Every element of a set, in its part's order and then its owner's order. */
export async function listSetElements(runner: QueryRunner, groupId: string): Promise<SetElementRecord[]> {
  return await runner<SetElementRecord[]>`
    SELECT element.id, element.kind, element.amount_min, element.amount_max, element.part_id, element.alternative_id, element.name,
           (element.withdrawn_at IS NULL AND NOT element.received AND owner.status = 'active') AS is_offered
      FROM gifts element JOIN users owner ON owner.id = element.owner_id
      LEFT JOIN gift_group_parts part ON part.id = element.part_id
      LEFT JOIN gift_part_alternatives alternative ON alternative.id = element.alternative_id
     WHERE element.group_id = ${groupId}
     ORDER BY part.position NULLS LAST, alternative.position NULLS LAST, element.option_position NULLS LAST, element.created_at, element.id`
}

export async function listGroupAlternatives(runner: QueryRunner, groupId: string): Promise<GiftAlternativeRecord[]> {
  return await runner<GiftAlternativeRecord[]>`
    SELECT alternative.id, alternative.part_id, alternative.position, alternative.units
      FROM gift_part_alternatives alternative JOIN gift_group_parts part ON part.id = alternative.part_id
     WHERE part.group_id = ${groupId} ORDER BY part.position, alternative.position, alternative.created_at, alternative.id`
}

export async function insertAlternative(runner: QueryRunner, alternative: GiftAlternativeRecord): Promise<void> {
  await runner`
    INSERT INTO gift_part_alternatives (id, part_id, position, units)
    VALUES (${alternative.id}, ${alternative.partId}, ${alternative.position}, ${alternative.units})`
}

/** The place after the part's last alternative. */
export async function findNextAlternativePosition(runner: QueryRunner, partId: string): Promise<number> {
  const [row] = await runner<{ next: number }[]>`SELECT COALESCE(MAX(position) + 1, 0)::int AS next FROM gift_part_alternatives WHERE part_id = ${partId}`
  return Math.min(row?.next ?? 0, 100_000)
}

/** An alternative's place in its part (always allowed: the composition does not change). */
export async function updateAlternativePosition(runner: QueryRunner, alternativeId: string, position: number): Promise<void> {
  await runner`UPDATE gift_part_alternatives SET position = ${position} WHERE id = ${alternativeId}`
}

/** The parts of every set of an owner, with their elements' names (for "one more choice of…"). */
export async function listOwnerSetParts(runner: QueryRunner, ownerId: string): Promise<(GiftPartRecord & { names: (string | null)[] })[]> {
  return await runner<(GiftPartRecord & { names: (string | null)[] })[]>`
    SELECT part.id, part.group_id, part.position, part.label, part.pick_min, part.pick_max,
           COALESCE((SELECT array_agg(element.name ORDER BY element.option_position NULLS LAST, element.created_at)
                       FROM gifts element WHERE element.part_id = part.id AND element.withdrawn_at IS NULL), '{}') AS names
      FROM gift_group_parts part JOIN gift_groups grp ON grp.id = part.group_id
     WHERE grp.owner_id = ${ownerId} AND grp.kind = 'set'
     ORDER BY part.group_id, part.position, part.created_at`
}

export async function insertPart(runner: QueryRunner, part: GiftPartRecord): Promise<void> {
  await runner`
    INSERT INTO gift_group_parts (id, group_id, position, label, pick_min, pick_max)
    VALUES (${part.id}, ${part.groupId}, ${part.position}, ${part.label}, ${part.pickMin}, ${part.pickMax})`
}

/** The place after the set's last part. */
export async function findNextPartPosition(runner: QueryRunner, groupId: string): Promise<number> {
  const [row] = await runner<{ next: number }[]>`SELECT COALESCE(MAX(position) + 1, 0)::int AS next FROM gift_group_parts WHERE group_id = ${groupId}`
  return Math.min(row?.next ?? 0, 100_000)
}

/** A part's name and place (always allowed: the composition does not change). */
export async function updatePartLook(runner: QueryRunner, partId: string, label: string | null, position: number): Promise<void> {
  await runner`UPDATE gift_group_parts SET label = ${label}, position = ${position} WHERE id = ${partId}`
}

/** Puts elements in a part's alternative (or out of every part: both null), in the order given (their place inside). */
export async function placeElements(runner: QueryRunner, groupId: string, place: { partId: string, alternativeId: string } | null, order: readonly string[]): Promise<void> {
  await runner`
    UPDATE gifts SET part_id = ${place?.partId ?? null}, alternative_id = ${place?.alternativeId ?? null}, option_position = (placed.position - 1)::integer
      FROM unnest(${order as string[]}::uuid[]) WITH ORDINALITY AS placed(id, position)
     WHERE gifts.id = placed.id AND gifts.group_id = ${groupId}`
}

export async function updateGroupKind(runner: QueryRunner, groupId: string, kind: 'options' | 'set'): Promise<void> {
  await runner`UPDATE gift_groups SET kind = ${kind} WHERE id = ${groupId}`
}
