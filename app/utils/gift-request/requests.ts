import type { GiftKind } from '#shared/constants/statuses'
import type { GiftCreateRequest } from '~/services/family/gift-service'
import { buildSubmittedValues } from '~/utils/gift-form-values'
import type { AmountChoice, DraftEntry } from './draft'
import type { RequestRules } from './visibility'

/**
 * 16.14.0: what the request sends for each gift: the existing form's fields (hidden ones left out, exactly as the form
 * sends them) and where the gift goes — on its own, a new group or pack, or one of the owner's (a part of a pack).
 */
export type EntryPlace
  = | { kind: 'alone' }
    | { kind: 'newGroup', name: string, groupKind: 'options' | 'set', quantity?: number, partialOk?: boolean }
    | { kind: 'group', groupId: string, quantity?: number, partialOk?: boolean, partId?: string | null, optionalPart?: boolean }

/** "Sorpréndeme": from 0 up to the starting maximum of the kind (or the list's highest amount when there is none). */
export function readSurpriseRange(rules: RequestRules, kind: GiftKind): { min: number, max: number } {
  const start = kind === 'money' ? rules.amountLimits.moneyDefaultMax : rules.amountLimits.giftcardDefaultMax
  return { min: 0, max: start || rules.amountLimits.maximum }
}

function applyAmountChoice(request: GiftCreateRequest, kind: GiftKind, choice: AmountChoice, rules: RequestRules): GiftCreateRequest {
  if (kind === 'item' || choice !== 'surprise') return request
  const range = readSurpriseRange(rules, kind)
  return { ...request, amountMin: range.min, amountMax: range.max }
}

function describePlace(place: EntryPlace): Partial<GiftCreateRequest> {
  if (place.kind === 'alone') return { groupId: null }
  const units = {
    ...(place.quantity !== undefined ? { quantity: place.quantity } : {}),
    ...(place.partialOk !== undefined && (place.quantity ?? 1) > 1 ? { partialOk: place.partialOk } : {}),
  }
  if (place.kind === 'newGroup') return { newGroupName: place.name, newGroupKind: place.groupKind, ...units }
  const part = place.optionalPart ? { optionalPart: true } : place.partId ? { partId: place.partId } : {}
  return { groupId: place.groupId, ...part, ...units }
}

/**
 * The request of one gift. Its own units only on its own (a group's or pack's units are theirs: sent with the place,
 * or arranged on the pack afterwards).
 */
export function buildEntryRequest(entry: DraftEntry, rules: RequestRules, place: EntryPlace): GiftCreateRequest {
  const submitted = buildSubmittedValues({ ...entry.values, acknowledgedNoGuarantee: true }, rules)
  const { quantity: _quantity, partialOk: _partialOk, groupId: _groupId, ...fields } = submitted
  const own = place.kind === 'alone' && entry.values.kind === 'item'
    ? { ...(submitted.quantity !== undefined ? { quantity: submitted.quantity } : {}), ...(submitted.partialOk !== undefined ? { partialOk: submitted.partialOk } : {}) }
    : {}
  const request = { ...fields, ...own, ...describePlace(place), kind: entry.values.kind, acknowledgedNoGuarantee: true } as GiftCreateRequest
  const withSecondStore = entry.hasSecondStore ? request : { ...request, altUrl: null, altStore: null }
  return applyAmountChoice(entry.values.kind === 'item' ? withSecondStore : request, entry.values.kind, entry.amountChoice, rules)
}
