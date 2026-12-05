import { TUNING } from '#shared/config/tuning'
import type { Gift, GiftGroupSummary } from '#shared/contracts/gift'
import type { PublicSettings } from '#shared/contracts/settings'
import type { GiftKind } from '#shared/constants/statuses'
import { GIFT_FIELDS_BY_KIND, readFieldMode, type GiftField } from '#shared/domain/gift-fields'
import { computeChanges } from './object-diff'

export interface GiftFormValues {
  kind: GiftKind
  amountMin: number | null
  amountMax: number | null
  /** Only asked when creating: nobody guarantees the gift will come */
  acknowledgedNoGuarantee: boolean
  name: string
  price: number | null
  /** Price with discount at the link (only with a link) */
  salePrice: number | null
  url: string
  store: string
  /** Another place to find it (optional, both) */
  altUrl: string
  altStore: string
  notes: string
  variant: string
  priority: number
  categoryId: number | null
  secondhandOk: boolean
  /** Units of an item (x1 by default) */
  quantity: number
  /** Several units: givers may take some (true) or must take all (false); asked once there are several */
  partialOk: boolean | null
  /**
   * An independent gift (default), one option of a group (the person asks for one of the options) or (16.8.0) an
   * element of a set (given together with the others)
   */
  grouping: 'single' | 'option' | 'element'
  groupChoice: 'new' | 'existing'
  groupId: string | null
  newGroupName: string
  /** 16.8.0, an element joining an existing set: the part it joins as one more choice (null: a part of its own) */
  partId: string | null
}

/** What is sent: the form's fields, and the group as the API takes it (an id, a new name and kind, or none). */
export type SubmittedGift = Partial<Omit<GiftFormValues, 'grouping' | 'groupChoice'>> & { newGroupKind?: 'options' | 'set', optionalPart?: boolean }

/** 16.11.1: the "which part" choice that puts the element in an optional part of its own ("maybe D") */
export const OPTIONAL_PART_CHOICE = 'optional'

function readGrouping(group: { kind: 'options' | 'set' } | null): GiftFormValues['grouping'] {
  if (!group) return 'single'
  return group.kind === 'set' ? 'element' : 'option'
}

type FormRules = Pick<PublicSettings, 'giftFieldModes' | 'quantityMode' | 'amountLimits'>

const DEFAULT_PRIORITY = TUNING.appComposablesGiftForm.DEFAULT_PRIORITY

/**
 * Money starts at a minimum of 0; money and gift cards start at the admin's maximum (0 = empty). "Add an option" from
 * a group starts as an option of it, with the group's units.
 */
export function createEmptyGiftForm(kind: GiftKind, rules: FormRules, presetGroup: GiftGroupSummary | null = null): GiftFormValues {
  const startMax = kind === 'money' ? rules.amountLimits.moneyDefaultMax : kind === 'giftcard' ? rules.amountLimits.giftcardDefaultMax : 0
  return {
    kind, amountMin: kind === 'item' ? null : 0, amountMax: startMax || null, acknowledgedNoGuarantee: false,
    name: '', price: null, salePrice: null, url: '', store: '', altUrl: '', altStore: '', notes: '', variant: '', priority: DEFAULT_PRIORITY, categoryId: null, secondhandOk: false,
    quantity: presetGroup?.quantity ?? 1, partialOk: presetGroup && presetGroup.quantity > 1 ? presetGroup.partialOk : null,
    grouping: readGrouping(presetGroup), groupChoice: 'existing', groupId: presetGroup?.id ?? null, newGroupName: '', partId: null,
  }
}

/** Switching kind keeps what was typed in common and restarts the range with the kind's defaults. */
export function switchGiftKind(values: GiftFormValues, kind: GiftKind, rules: FormRules): GiftFormValues {
  const fresh = createEmptyGiftForm(kind, rules)
  return { ...values, kind, amountMin: fresh.amountMin, amountMax: fresh.amountMax, quantity: 1, partialOk: null }
}

export function readGiftFormValues(gift: Gift): GiftFormValues {
  const range = gift.money ?? gift.giftCard
  return {
    kind: gift.kind, amountMin: range?.min ?? null, amountMax: range?.max ?? null, acknowledgedNoGuarantee: true,
    name: gift.name ?? '', price: gift.price, salePrice: gift.salePrice, url: gift.url ?? '', store: gift.store ?? '',
    altUrl: gift.altUrl ?? '', altStore: gift.altStore ?? '', notes: gift.notes ?? '', variant: gift.variant ?? '',
    priority: gift.priority, categoryId: gift.categoryId, secondhandOk: gift.secondhandOk,
    quantity: gift.units.quantity, partialOk: gift.units.quantity > 1 ? gift.units.partialOk : null,
    grouping: readGrouping(gift.group), groupChoice: 'existing', groupId: gift.group?.id ?? null, newGroupName: '', partId: gift.part?.id ?? null,
  }
}

/** The form inputs each configurable field fills. */
const FIELD_KEYS: Record<GiftField, (keyof GiftFormValues)[]> = {
  name: ['name'], price: ['price', 'salePrice'], link: ['url', 'store', 'salePrice', 'altUrl', 'altStore'], photo: [], category: ['categoryId'], notes: ['notes'], variant: ['variant'],
  amountMin: ['amountMin'], store: ['store'],
}

/** Keys of the form that a kind never has. */
const FOREIGN_KEYS: Record<GiftKind, (keyof GiftFormValues)[]> = {
  item: ['amountMin', 'amountMax'],
  money: ['price', 'salePrice', 'url', 'store', 'altUrl', 'altStore', 'variant', 'categoryId', 'secondhandOk', 'quantity', 'partialOk', 'groupId', 'newGroupName', 'partId'],
  giftcard: ['price', 'salePrice', 'altUrl', 'altStore', 'variant', 'secondhandOk', 'quantity', 'partialOk', 'groupId', 'newGroupName', 'partId'],
}

/**
 * The group as the API takes it: none (null id), a new one by name (16.8.0: and kind), or an existing one by id
 * (16.8.0: with the part of a set).
 */
function describeGroup(values: GiftFormValues): Pick<SubmittedGift, 'groupId' | 'newGroupName' | 'newGroupKind' | 'partId' | 'optionalPart'> {
  if (values.grouping === 'single') return { groupId: null }
  const isElement = values.grouping === 'element'
  if (values.groupChoice === 'new') return { newGroupName: values.newGroupName.trim(), ...(isElement ? { newGroupKind: 'set' as const } : {}) }
  if (isElement && values.partId === OPTIONAL_PART_CHOICE) return { groupId: values.groupId, partId: null, optionalPart: true }
  return isElement ? { groupId: values.groupId, partId: values.partId } : { groupId: values.groupId }
}

/**
 * What is sent: nothing the kind does not have, nothing the admin hides (the server keeps or empties those), units
 * only for items while the multiplier is on, and the "some or all" answer only with several units.
 */
export function buildSubmittedValues(values: GiftFormValues, rules: FormRules): SubmittedGift {
  const hidden = GIFT_FIELDS_BY_KIND[values.kind].filter(field => readFieldMode(rules.giftFieldModes, values.kind, field) === 'off')
  const isGiftcardLink = (field: GiftField): boolean => values.kind === 'giftcard' && field === 'link'
  const dropped = new Set<keyof GiftFormValues>(FOREIGN_KEYS[values.kind])
  for (const field of hidden) for (const key of isGiftcardLink(field) ? ['url' as const] : FIELD_KEYS[field]) dropped.add(key)
  if (values.kind === 'item' && rules.quantityMode === 'off') ['quantity', 'partialOk'].forEach(key => dropped.add(key as keyof GiftFormValues))
  if (values.quantity <= 1) dropped.add('partialOk')
  const { grouping: _grouping, groupChoice: _choice, groupId: _id, newGroupName: _name, partId: _part, ...fields } = values
  // The discount is the link's offer: without a link (or a price) it goes away
  const salePrice = values.url.trim() && values.price !== null ? fields.salePrice : null
  const withGroup: SubmittedGift = { ...fields, salePrice, ...describeGroup(values) }
  return Object.fromEntries(Object.entries(withGroup).filter(([key]) => !dropped.has(key as keyof GiftFormValues))) as SubmittedGift
}

/** An edit's changes. Moving to another group, or out of one, also sends the units: they belong to the group. */
export function computeGiftChanges(gift: Gift, prepared: SubmittedGift, rules: FormRules): SubmittedGift {
  const changes: SubmittedGift = computeChanges(buildSubmittedValues(readGiftFormValues(gift), rules), prepared)
  // A part always travels with its set (16.8.0)
  if ('partId' in changes && !('groupId' in changes)) changes.groupId = prepared.groupId
  if (!('groupId' in changes) && !('newGroupName' in changes)) return changes
  const units = Object.entries(prepared).filter(([key]) => key === 'quantity' || key === 'partialOk')
  return { ...changes, ...Object.fromEntries(units) }
}
