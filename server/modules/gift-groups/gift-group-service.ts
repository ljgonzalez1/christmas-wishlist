import type { GiftGroupSummary } from '#shared/contracts/gift'
import { listOwnerSetParts } from './gift-part-repository'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, NotFoundError } from '#server/core/errors/app-errors'
import { sanitizeText } from '#shared/text/sanitize-text'
import { assertNamesNotReserved } from '../accounts/reserved-names'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { findGroupForUpdate, listGroupOptionIds, listOwnedGroups, placeGroupOptions, renameGroup } from './gift-group-repository'

/** The owner's groups and sets (to add an option or an element to one of them); a set with its parts (16.8.0). */
export async function listOwnGroups(ownerId: string): Promise<GiftGroupSummary[]> {
  const [groups, parts] = await Promise.all([listOwnedGroups(getDatabase(), ownerId), listOwnerSetParts(getDatabase(), ownerId)])
  return groups.map(group => ({
    id: group.id, name: sanitizeText(group.name), kind: group.kind, quantity: group.quantity, partialOk: group.partialOk, optionCount: group.optionCount,
    parts: parts.filter(part => part.groupId === group.id).map(part => ({
      id: part.id, label: part.label ? sanitizeText(part.label) : null, names: part.names.map(name => sanitizeText(name ?? '')).filter(Boolean),
    })),
  }))
}

/**
 * Only the owner orders a group's options (16.6.1): whoever gives sees them in that order. The order names options of
 * the group, each once; any it leaves out (e.g. one withdrawn while somebody holds it) keeps its turn after them.
 */
export async function sortOwnGroupOptions(ownerId: string, groupId: string, order: readonly string[], actor: AuditActor): Promise<void> {
  await getDatabase().begin(async (transaction) => {
    const group = await findGroupForUpdate(transaction, groupId, null)
    if (!group || group.ownerId !== ownerId) throw new NotFoundError('errors.groupNotFound')
    const current = await listGroupOptionIds(transaction, groupId)
    const isValid = new Set(order).size === order.length && order.every(id => current.includes(id))
    if (!isValid) throw new BadRequestError('errors.optionsNotOfGroup')
    await placeGroupOptions(transaction, groupId, [...order, ...current.filter(id => !order.includes(id))])
  })
  await recordAudit(actor, 'gift_updated', { type: 'gift', id: groupId }, { group: true, order: true })
}

/** Only the owner renames a group (its units change through any of its options). */
export async function renameOwnGroup(ownerId: string, groupId: string, name: string, actor: AuditActor): Promise<void> {
  await assertNamesNotReserved({ name })
  await getDatabase().begin(async (transaction) => {
    const group = await findGroupForUpdate(transaction, groupId, null)
    if (!group || group.ownerId !== ownerId) throw new NotFoundError('errors.groupNotFound')
    await renameGroup(transaction, groupId, name)
  })
  await recordAudit(actor, 'gift_updated', { type: 'gift', id: groupId }, { group: true })
}
