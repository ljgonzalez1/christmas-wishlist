import type { GiftKind } from '../constants/statuses'

/**
 * What the admin decides for each field of each kind of gift: hidden ("off": not asked and not shown), optional (says
 * so), recommended (16.9.0: says so, and once per gift a reminder lists what stays empty) or required (red asterisk).
 * Checked when something is created or a field is changed: gifts saved under other settings stay valid (every
 * configurable column is nullable and the views have fallbacks). A recommended photo is the main one.
 */
export const FIELD_MODES = ['off', 'optional', 'recommended', 'required'] as const
export type FieldMode = typeof FIELD_MODES[number]

export const ITEM_FIELDS = ['name', 'price', 'link', 'photo', 'category', 'notes', 'variant'] as const
export const MONEY_FIELDS = ['name', 'amountMin', 'notes'] as const
export const GIFTCARD_FIELDS = ['name', 'store', 'link', 'notes', 'amountMin', 'category'] as const
export type ItemField = typeof ITEM_FIELDS[number]
export type MoneyField = typeof MONEY_FIELDS[number]
export type GiftcardField = typeof GIFTCARD_FIELDS[number]
export type GiftField = ItemField | MoneyField | GiftcardField

export const GIFT_FIELDS_BY_KIND = { item: ITEM_FIELDS, money: MONEY_FIELDS, giftcard: GIFTCARD_FIELDS } as const satisfies Record<GiftKind, readonly GiftField[]>

export interface GiftFieldModes {
  item: Record<ItemField, FieldMode>
  money: Record<MoneyField, FieldMode>
  giftcard: Record<GiftcardField, FieldMode>
}

/**
 * Items keep the earlier rules (name, price and link or shop required). Money: name hidden ("Money" is shown),
 * minimum optional (0), description optional. Gift card: name hidden ("Gift card"), company or shop required,
 * link required (the company's site: the card's picture takes its colors, logo and name), description optional,
 * minimum optional, category hidden (name and description already say what it is). The maximum of money and gift
 * cards is always required and not configurable.
 */
export const DEFAULT_GIFT_FIELD_MODES: GiftFieldModes = {
  item: { name: 'required', price: 'required', link: 'required', photo: 'optional', category: 'optional', notes: 'optional', variant: 'optional' },
  money: { name: 'off', amountMin: 'optional', notes: 'optional' },
  giftcard: { name: 'off', store: 'required', link: 'required', notes: 'optional', amountMin: 'optional', category: 'off' },
}

function isFieldMode(value: unknown): value is FieldMode {
  return typeof value === 'string' && (FIELD_MODES as readonly string[]).includes(value)
}

function normalizeKindModes<TField extends string>(raw: unknown, fields: readonly TField[], defaults: Record<TField, FieldMode>): Record<TField, FieldMode> {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<string, unknown>>
  const modes = {} as Record<TField, FieldMode>
  for (const field of fields) {
    const value = source[field]
    // Settings of earlier versions stored true/false (required or not)
    modes[field] = isFieldMode(value) ? value : typeof value === 'boolean' ? (value ? 'required' : 'optional') : defaults[field]
  }
  return modes
}

/** Stored or received modes made valid: anything missing or malformed takes the default. */
export function normalizeGiftFieldModes(raw: unknown): GiftFieldModes {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<GiftKind, unknown>>
  return {
    item: normalizeKindModes(source.item, ITEM_FIELDS, DEFAULT_GIFT_FIELD_MODES.item),
    money: normalizeKindModes(source.money, MONEY_FIELDS, DEFAULT_GIFT_FIELD_MODES.money),
    giftcard: normalizeKindModes(source.giftcard, GIFTCARD_FIELDS, DEFAULT_GIFT_FIELD_MODES.giftcard),
  }
}

/** The mode of a field for a kind; fields a kind does not have are "off". */
export function readFieldMode(modes: GiftFieldModes, kind: GiftKind, field: GiftField): FieldMode {
  const kindModes = modes[kind] as Partial<Record<GiftField, FieldMode>>
  return kindModes[field] ?? 'off'
}

/** The configurable parts of a gift as a form or the database holds them. */
export interface GiftDraftFields {
  kind: GiftKind
  name: string | null
  price: number | null
  url: string | null
  store: string | null
  notes: string | null
  variant: string | null
  categoryId: number | null
  amountMin: number | null
}

/** Which configurable fields a draft provides (blank text counts as missing). */
export function describeGiftPresence(draft: GiftDraftFields, hasPhoto: boolean): Record<GiftField, boolean> {
  const isFilled = (text: string | null): boolean => !!text?.trim()
  const hasLink = draft.kind === 'item' ? isFilled(draft.url) || isFilled(draft.store) : isFilled(draft.url)
  return {
    name: isFilled(draft.name),
    price: draft.price !== null,
    link: hasLink,
    photo: hasPhoto,
    category: draft.categoryId !== null,
    notes: isFilled(draft.notes),
    variant: isFilled(draft.variant),
    amountMin: draft.amountMin !== null,
    store: isFilled(draft.store),
  }
}

/** Form input that carries each field (where its error is shown). */
export const GIFT_FIELD_INPUTS: Record<GiftField, string> = {
  name: 'name', price: 'price', link: 'url', photo: 'photo', category: 'categoryId', notes: 'notes', variant: 'variant',
  amountMin: 'amountMin', store: 'store',
}

/** Configurable fields an edit touches ("url" or "store" count as an item's link). */
export function listTouchedGiftFields(kind: GiftKind, changedKeys: readonly string[]): GiftField[] {
  return GIFT_FIELDS_BY_KIND[kind].filter(field => changedKeys.some(key => key === GIFT_FIELD_INPUTS[field] || (kind === 'item' && field === 'link' && key === 'store')))
}

/** Required fields of the kind the draft leaves empty (only among `onlyFields` when given: an edit). */
export function listMissingGiftFields(modes: GiftFieldModes, kind: GiftKind, presence: Record<GiftField, boolean>, onlyFields?: readonly GiftField[]): GiftField[] {
  return GIFT_FIELDS_BY_KIND[kind]
    .filter(field => readFieldMode(modes, kind, field) === 'required' && !presence[field])
    .filter(field => !onlyFields || onlyFields.includes(field))
}

/** Recommended fields of the kind the draft leaves empty (16.9.0: the owner is reminded once per gift). */
export function listMissingRecommendedFields(modes: GiftFieldModes, kind: GiftKind, presence: Record<GiftField, boolean>): GiftField[] {
  return GIFT_FIELDS_BY_KIND[kind].filter(field => readFieldMode(modes, kind, field) === 'recommended' && !presence[field])
}

/** Hidden fields of the kind: never asked, never shown, and left as they are when the gift is edited. */
export function listHiddenGiftFields(modes: GiftFieldModes, kind: GiftKind): GiftField[] {
  return GIFT_FIELDS_BY_KIND[kind].filter(field => readFieldMode(modes, kind, field) === 'off')
}
