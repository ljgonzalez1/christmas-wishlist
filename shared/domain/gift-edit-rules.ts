import type { GiftKind } from '../constants/statuses'

/**
 * When the owner may still change each field of a gift, set by the admin for each kind (16.5):
 *   - always:    also after somebody reserved it (whoever reserved it is told about the change);
 *   - unclaimed: only while nobody has reserved it;
 *   - never:     fixed once the gift is saved (chosen only when it is created).
 * The defaults are the rule of 16.1–16.4: the description, the size or model, the stars and the shops stay editable;
 * everything else locks once somebody reserves it. Marking a gift as received is always allowed and its kind never
 * changes. Gifts already saved are not touched by a change of these settings.
 */
export const EDIT_RULES = ['always', 'unclaimed', 'never'] as const
export type EditRule = typeof EDIT_RULES[number]

export const ITEM_EDIT_FIELDS = [
  'name', 'photos', 'price', 'salePrice', 'quantity', 'category', 'link', 'store', 'altLink', 'altStore', 'variant',
  'notes', 'priority', 'secondhand', 'group',
] as const
export const MONEY_EDIT_FIELDS = ['name', 'amounts', 'notes', 'priority'] as const
export const GIFTCARD_EDIT_FIELDS = ['name', 'store', 'link', 'amounts', 'category', 'notes', 'priority'] as const
export type ItemEditField = typeof ITEM_EDIT_FIELDS[number]
export type MoneyEditField = typeof MONEY_EDIT_FIELDS[number]
export type GiftcardEditField = typeof GIFTCARD_EDIT_FIELDS[number]
export type EditField = ItemEditField | MoneyEditField | GiftcardEditField

export const EDIT_FIELDS_BY_KIND = { item: ITEM_EDIT_FIELDS, money: MONEY_EDIT_FIELDS, giftcard: GIFTCARD_EDIT_FIELDS } as const satisfies Record<GiftKind, readonly EditField[]>

export interface GiftEditRules {
  item: Record<ItemEditField, EditRule>
  money: Record<MoneyEditField, EditRule>
  giftcard: Record<GiftcardEditField, EditRule>
}

export const DEFAULT_GIFT_EDIT_RULES: GiftEditRules = {
  item: {
    name: 'unclaimed', photos: 'unclaimed', price: 'unclaimed', salePrice: 'unclaimed', quantity: 'unclaimed', category: 'unclaimed',
    link: 'unclaimed', store: 'always', altLink: 'unclaimed', altStore: 'always', variant: 'always', notes: 'always', priority: 'always',
    secondhand: 'unclaimed', group: 'unclaimed',
  },
  money: { name: 'unclaimed', amounts: 'unclaimed', notes: 'always', priority: 'always' },
  giftcard: { name: 'unclaimed', store: 'always', link: 'unclaimed', amounts: 'unclaimed', category: 'unclaimed', notes: 'always', priority: 'always' },
}

/** The keys of a gift change (shared/validation/gift.ts) and the field the admin sets them as. */
const CHANGE_FIELDS: Readonly<Partial<Record<string, EditField>>> = {
  name: 'name', price: 'price', salePrice: 'salePrice', quantity: 'quantity', partialOk: 'quantity', categoryId: 'category',
  url: 'link', store: 'store', altUrl: 'altLink', altStore: 'altStore', variant: 'variant', notes: 'notes', priority: 'priority',
  secondhandOk: 'secondhand', groupId: 'group', newGroupName: 'group', newGroupKind: 'group', partId: 'group', amountMin: 'amounts', amountMax: 'amounts',
}

/** Always free: marking it as received does not change what is being given. */
const FREE_CHANGES: readonly string[] = ['received']

/** An option that somebody chose stays in its group (its givers chose it among those options): never "always". */
const FIELD_CHOICES: Readonly<Partial<Record<EditField, readonly EditRule[]>>> = { group: ['unclaimed', 'never'] }

/** The rules the admin may choose for a field. */
export function listEditRuleChoices(field: EditField): readonly EditRule[] {
  return FIELD_CHOICES[field] ?? EDIT_RULES
}

function isEditRuleOf(field: EditField, value: unknown): value is EditRule {
  return typeof value === 'string' && (listEditRuleChoices(field) as readonly string[]).includes(value)
}

function normalizeKindRules<TField extends EditField>(raw: unknown, fields: readonly TField[], defaults: Record<TField, EditRule>): Record<TField, EditRule> {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<string, unknown>>
  const rules = {} as Record<TField, EditRule>
  for (const field of fields) {
    const value = source[field]
    rules[field] = isEditRuleOf(field, value) ? value : defaults[field]
  }
  return rules
}

/**
 * Every field changeable at any time: what the admin uses when editing a member's gift for them (16.6). The rules
 * that protect givers still apply (an option somebody chose keeps its group, units and promised amounts stay).
 */
export function buildUnrestrictedEditRules(): GiftEditRules {
  const markAlways = <TField extends EditField>(fields: readonly TField[]): Record<TField, EditRule> =>
    Object.fromEntries(fields.map(field => [field, 'always'])) as Record<TField, EditRule>
  return { item: markAlways(ITEM_EDIT_FIELDS), money: markAlways(MONEY_EDIT_FIELDS), giftcard: markAlways(GIFTCARD_EDIT_FIELDS) }
}

/** Stored or received rules made valid: anything missing or malformed takes the default (= the earlier behaviour). */
export function normalizeGiftEditRules(raw: unknown): GiftEditRules {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<GiftKind, unknown>>
  return {
    item: normalizeKindRules(source.item, ITEM_EDIT_FIELDS, DEFAULT_GIFT_EDIT_RULES.item),
    money: normalizeKindRules(source.money, MONEY_EDIT_FIELDS, DEFAULT_GIFT_EDIT_RULES.money),
    giftcard: normalizeKindRules(source.giftcard, GIFTCARD_EDIT_FIELDS, DEFAULT_GIFT_EDIT_RULES.giftcard),
  }
}

/** The rule of a field for a kind; a field the kind does not have locks once reserved, like before 16.5. */
export function readEditRule(rules: GiftEditRules, kind: GiftKind, field: EditField): EditRule {
  return (rules[kind] as Partial<Record<EditField, EditRule>>)[field] ?? 'unclaimed'
}

function isAllowedBy(rule: EditRule, isReserved: boolean): boolean {
  return rule === 'always' || (rule === 'unclaimed' && !isReserved)
}

/** Whether the owner may change this field of a saved gift now (reserved or not). */
export function canEditGiftField(rules: GiftEditRules, kind: GiftKind, field: EditField, isReserved: boolean): boolean {
  return isAllowedBy(readEditRule(rules, kind, field), isReserved)
}

/** The field the admin sets a key of a gift change as (null: received, which is free, or a key the admin does not set). */
export function readChangeField(key: string): EditField | null {
  return CHANGE_FIELDS[key] ?? null
}

/** The rule of a key of a gift change; a key the admin does not set locks once reserved, like before 16.5. */
export function readChangeRule(rules: GiftEditRules, kind: GiftKind, key: string): EditRule {
  if (FREE_CHANGES.includes(key)) return 'always'
  const field = readChangeField(key)
  return field ? readEditRule(rules, kind, field) : 'unclaimed'
}

/**
 * The photos of a new item go up one by one right after it is created: during these minutes they still belong to
 * creating it, also when its photos may never change afterwards.
 */
export const NEW_GIFT_PHOTO_WINDOW_MS = 15 * 60 * 1000

/** Whether the owner may add, reorder or remove an item's photos now (`ageMs`: since the item was created). */
export function canEditGiftPhotos(rules: GiftEditRules, isReserved: boolean, ageMs: number): boolean {
  const rule = readEditRule(rules, 'item', 'photos')
  const isBeingCreated = ageMs >= 0 && ageMs < NEW_GIFT_PHOTO_WINDOW_MS
  return isAllowedBy(rule === 'never' && isBeingCreated ? 'unclaimed' : rule, isReserved)
}

type Comparable = string | number | boolean | null | undefined

/**
 * The fields of a change the gift refuses now (only those whose value really changes), as the admin set them: locked
 * after a reservation, or fixed since it was saved.
 */
export function findLockedGiftChanges(
  current: Readonly<Record<string, unknown>>, changes: Readonly<Record<string, unknown>>, rules: GiftEditRules, kind: GiftKind, isReserved: boolean,
): string[] {
  const locked: string[] = []
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || isAllowedBy(readChangeRule(rules, kind, key), isReserved)) continue
    // A new group name always moves the gift into a new group
    if (key === 'newGroupName') {
      if (typeof value === 'string' && value.trim()) locked.push(key)
      continue
    }
    const before = current[key] as Comparable
    if ((before ?? null) !== ((value as Comparable) ?? null)) locked.push(key)
  }
  return locked
}
