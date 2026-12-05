import { convertChosenElements, resolveSetChoice, type SetPartChoice } from '#shared/domain/gift-set-choice'
import { describeTakeChoice, MAX_GIFT_QUANTITY } from '#shared/domain/gift-units'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import { formatMoney } from '#shared/i18n/money-format'
import type { SetClaimInput } from '#shared/validation/gift-sets'
import { getDatabase } from '#server/core/database/connection'
import { BadRequestError, ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { resolveOrReject } from '../reservations/reservation-service'
import { claimReservation } from '../reservations/reservation-repository'
import type { SiteSettings } from '../settings/site-settings'
import { getSiteSettings } from '../settings/site-settings-service'
import { findGroupForUpdate } from './gift-group-repository'
import { listGroupAlternatives, listGroupParts, listSetElements, type SetElementRecord } from './gift-part-repository'

/**
 * 16.14.0: what a pack's money or gift card is given for: the amount the giver chose for one unit, inside its range,
 * times the units they take (null for an ordinary element).
 */
function resolveElementAmount(element: SetElementRecord, perUnit: number | undefined, units: number, settings: SiteSettings): number | null {
  if (element.kind === 'item') return null
  const min = element.amountMin ?? 0
  const max = element.amountMax ?? 0
  if (perUnit === undefined || perUnit < min || perUnit > max) {
    const format = (value: number): string => formatMoney(value, settings.currency, settings.defaultLocale)
    throw new ValidationError({ amounts: createDeferredMessage('validation.packAmount', { name: element.name ?? '…', min: format(min), max: format(max) }) })
  }
  return perUnit * units
}

/**
 * Giving a combined gift (16.8.0; alternatives with units: 16.9.0), atomically (the set's row is locked first): every
 * part always included, as many alternatives of each choice as it asks for (16.11.1: none of an optional part), each alternative with all its units
 * (shared as the giver chose among its elements), all for the same number of sets — within what the set has left
 * (all of it unless the admin's multiplier and the owner allow taking some). A giver gives a set once; to change their
 * choice they give it back and choose again. The database checks the same when the transaction commits. 16.14.0: its
 * money and gift cards are given for the amount the giver chose for each (per unit, inside its range).
 */
export async function claimSet(reserverId: string, groupId: string, input: SetClaimInput, actor: AuditActor): Promise<void> {
  const settings = await getSiteSettings()
  const outcome = await getDatabase().begin(async (transaction) => {
    const group = await findGroupForUpdate(transaction, groupId, reserverId)
    if (!group || group.kind !== 'set') throw new NotFoundError('errors.giftNotFound')
    if (group.ownerId === reserverId) throw new BadRequestError('errors.ownGift')
    if (group.heldByViewer > 0) throw new ConflictError('errors.setAlreadyYours')
    const state = { quantity: group.quantity, reservedTotal: group.reservedTotal, heldByViewer: 0 }
    const choice = describeTakeChoice(state, { quantityMode: settings.quantityMode, partialOk: group.partialOk })
    if (!choice) throw new ConflictError(group.reservedTotal > 0 ? 'errors.alreadyReserved' : 'errors.giftUnavailable')
    const sets = resolveOrReject(choice, input.sets)
    const [parts, alternatives, elements] = await Promise.all([
      listGroupParts(transaction, groupId), listGroupAlternatives(transaction, groupId), listSetElements(transaction, groupId),
    ])
    const choiceParts: SetPartChoice[] = parts.map(part => ({
      id: part.id, pickMin: part.pickMin, pickMax: part.pickMax,
      alternatives: alternatives.filter(alternative => alternative.partId === part.id).map(alternative => ({
        id: alternative.id, units: alternative.units,
        elements: elements.filter(element => element.alternativeId === alternative.id).map(element => ({ id: element.id, isOffered: element.isOffered })),
      })),
    }))
    const result = resolveSetChoice(choiceParts, input.picks ?? convertChosenElements(choiceParts, input.chosen ?? []))
    if (result.kind === 'empty') throw new ValidationError({ chosen: createDeferredMessage('validation.setChoiceEmpty') })
    if (result.kind === 'invalid') {
      const part = parts.find(candidate => candidate.id === result.partId)
      if (!part) throw new NotFoundError('errors.giftNotFound')
      const names = elements.filter(element => element.partId === part.id).map(element => element.name ?? '…').join(' / ')
      throw new ValidationError({ chosen: createDeferredMessage('validation.setChoice', { part: part.label ?? names, min: part.pickMin, max: part.pickMax }) })
    }
    if (result.items.some(item => item.units * sets > MAX_GIFT_QUANTITY)) throw new ValidationError({ sets: createDeferredMessage('validation.outOfRange') })
    const amounts = new Map((input.amounts ?? []).map(entry => [entry.giftId, entry.amount]))
    for (const item of result.items) {
      const element = elements.find(candidate => candidate.id === item.giftId)
      if (!element) throw new NotFoundError('errors.giftNotFound')
      const units = item.units * sets
      await claimReservation(transaction, item.giftId, reserverId, units, resolveElementAmount(element, amounts.get(item.giftId), units, settings))
    }
    return { sets, elements: result.items.length, units: result.items.reduce((sum, item) => sum + item.units, 0) }
  })
  await recordAudit(actor, 'gift_reserved', { type: 'gift', id: groupId }, { set: true, ...outcome })
}
