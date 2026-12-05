import type { PublicSettings } from '#shared/contracts/settings'
import type { GiftKind } from '#shared/constants/statuses'
import { canEditGiftField, EDIT_FIELDS_BY_KIND, readChangeField, readEditRule, type EditField } from '#shared/domain/gift-edit-rules'
import { readFieldMode, type GiftField } from '#shared/domain/gift-fields'

/** Fields the gift form shows disabled (true = it cannot change now). Nothing is locked while creating. */
export type GiftEditLocks = Readonly<Partial<Record<EditField, boolean>>>

type EditRulesSettings = Pick<PublicSettings, 'giftEditRules' | 'giftFieldModes' | 'quantityMode'>

/** The gift being edited, as the form knows it (null while creating) */
interface EditedGift {
  kind: GiftKind
  /** true: somebody reserved it and the owner may know it (otherwise the server still refuses what is locked) */
  isClaimed: boolean | null
}

/** What the admin's rules lock in the form now: fields fixed once saved, and the reserved gift's locked ones. */
export function buildGiftEditLocks(settings: EditRulesSettings, gift: EditedGift | null): GiftEditLocks {
  if (!gift) return {}
  const isReserved = gift.isClaimed === true
  return Object.fromEntries(EDIT_FIELDS_BY_KIND[gift.kind].map(field => [field, !canEditGiftField(settings.giftEditRules, gift.kind, field, isReserved)]))
}

/** Why fields are locked while editing: fixed by the admin since it was saved, and/or reserved by somebody. */
export function describeGiftEditLocks(settings: EditRulesSettings, gift: EditedGift | null): { isFixed: boolean, isClaimed: boolean } {
  if (!gift) return { isFixed: false, isClaimed: false }
  const rules = EDIT_FIELDS_BY_KIND[gift.kind].map(field => readEditRule(settings.giftEditRules, gift.kind, field))
  return { isFixed: rules.includes('never'), isClaimed: gift.isClaimed === true && rules.includes('unclaimed') }
}

/** The form field (shown or hidden by the admin) each edit field depends on; null: always shown */
const SHOWN_WITH: Readonly<Record<GiftKind, Partial<Record<EditField, GiftField>>>> = {
  item: { name: 'name', photos: 'photo', price: 'price', salePrice: 'price', category: 'category', link: 'link', store: 'link', altLink: 'link', altStore: 'link', variant: 'variant', notes: 'notes' },
  money: { name: 'name', notes: 'notes' },
  giftcard: { name: 'name', store: 'store', link: 'link', category: 'category', notes: 'notes' },
}

/** While creating: the fields shown for this kind that cannot change once the gift is saved (the form says so). */
export function listFixedOnceSaved(settings: EditRulesSettings, kind: GiftKind): EditField[] {
  return EDIT_FIELDS_BY_KIND[kind].filter((field) => {
    if (readEditRule(settings.giftEditRules, kind, field) !== 'never') return false
    if (field === 'quantity') return settings.quantityMode === 'available'
    const shownWith = SHOWN_WITH[kind][field]
    return !shownWith || readFieldMode(settings.giftFieldModes, kind, shownWith) !== 'off'
  })
}

/** A change without the keys of locked fields (only values the form derived itself, the owner cannot touch them). */
export function dropLockedChanges<TChanges extends object>(changes: TChanges, locks: GiftEditLocks): Partial<TChanges> {
  return Object.fromEntries(Object.entries(changes).filter(([key]) => {
    const field = readChangeField(key)
    return !field || !locks[field]
  })) as Partial<TChanges>
}
