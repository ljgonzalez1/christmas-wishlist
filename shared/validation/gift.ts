import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { GIFT_KINDS, RESERVATION_STATUSES } from '../constants/statuses'
import { MONEY_MAX_MINOR } from '../i18n/currencies'
import { MAX_GIFT_QUANTITY } from '../domain/gift-units'
import { checkGrouping } from './gift-grouping'
import { buildOptionalTextSchema, buildTextSchema, moneySchema, optionalMoneySchema, urlSchema, uuidSchema, z } from './primitives'

export const GIFT_PRIORITY_VALUES = [1, 2, 3] as const

const prioritySchema = z.union([z.number(), z.string()])
  .transform(Number)
  .refine(value => (GIFT_PRIORITY_VALUES as readonly number[]).includes(value), message('validation.priority'))

const categoryIdSchema = z.union([z.number(), z.string(), z.null(), z.undefined()])
  .transform(value => (value === null || value === undefined || value === '' ? null : Number(value)))
  .refine(value => value === null || (Number.isInteger(value) && value > 0 && value < 1_000_000), message('validation.category'))
  .optional()

/** Every field is optional here: which ones are required is a site setting, checked by the server on save. */
const giftFields = {
  name: buildOptionalTextSchema(120),
  price: z.union([moneySchema, z.null()]).optional(),
  /** An item's price with discount at its link (needs the link and the price, and is below it) */
  salePrice: z.union([moneySchema, z.null()]).optional(),
  url: urlSchema,
  store: buildOptionalTextSchema(80),
  /** Another place to find an item (both optional) */
  altUrl: urlSchema,
  altStore: buildOptionalTextSchema(80),
  notes: buildOptionalTextSchema(1000, true),
  variant: buildOptionalTextSchema(120),
  priority: prioritySchema.default(1),
  categoryId: categoryIdSchema,
  secondhandOk: z.boolean().default(false),
  amountMin: optionalMoneySchema,
  amountMax: z.union([moneySchema, z.null()]).optional(),
  quantity: z.number({ error: message('validation.outOfRange') }).int(message('validation.outOfRange')).min(1, message('validation.outOfRange'))
    .max(MAX_GIFT_QUANTITY, message('validation.outOfRange')).optional(),
  /** Several units: givers may take some (true) or must take them all (false) */
  partialOk: z.boolean().nullable().optional(),
  /**
   * Alternatives (items only): an option of one of the owner's groups (groupId), of a new group (newGroupName), or an
   * independent gift (neither; null groupId takes it out of its group). Quantity and partialOk then apply to the group.
   */
  groupId: uuidSchema.nullable().optional(),
  newGroupName: buildOptionalTextSchema(120),
  /** 16.8.0: a new group is a set (its elements given together) instead of options to choose among */
  newGroupKind: z.enum(['options', 'set']).optional(),
  /** 16.8.0, an element of a set: the part it joins as one more choice (absent or null: a part of its own, always included) */
  partId: uuidSchema.nullable().optional(),
  /** 16.11.1, joining a set in a part of its own: that part is optional ("maybe D": whoever gives may leave it out) */
  optionalPart: z.boolean().optional(),
}

interface AmountRange {
  kind?: 'item' | 'money' | 'giftcard'
  price?: number | null
  amountMin?: number | null
  amountMax?: number | null
  quantity?: number
}

/** Money and gift cards: a range (0 ≤ min ≤ max, max required), no price nor units; an item, no range (16: fields per site setting). */
function checkAmountRange(gift: AmountRange, context: z.RefinementCtx): void {
  const isRanged = gift.kind === 'money' || gift.kind === 'giftcard'
  if (!isRanged) {
    if ((gift.amountMin ?? gift.amountMax ?? null) !== null) context.addIssue({ code: 'custom', path: ['amountMin'], message: message('validation.moneyRange') })
    return
  }
  if (gift.amountMax === null || gift.amountMax === undefined) context.addIssue({ code: 'custom', path: ['amountMax'], message: message('validation.amountMaxRequired') })
  else if ((gift.amountMin ?? 0) > gift.amountMax) context.addIssue({ code: 'custom', path: ['amountMin'], message: message('validation.moneyRange') })
  if (gift.price !== null && gift.price !== undefined) context.addIssue({ code: 'custom', path: ['price'], message: message('validation.moneyNoPrice') })
  if (gift.quantity !== undefined && gift.quantity !== 1) context.addIssue({ code: 'custom', path: ['quantity'], message: message('validation.outOfRange') })
}

/** A price with discount is an item's offer at its link: with the link, and below the price when both are sent. */
function checkSalePrice(gift: AmountRange & { salePrice?: number | null, url?: string | null }, context: z.RefinementCtx): void {
  if (gift.salePrice === null || gift.salePrice === undefined) return
  if (gift.kind !== undefined && gift.kind !== 'item') context.addIssue({ code: 'custom', path: ['salePrice'], message: message('validation.moneyNoPrice') })
  else if (gift.url === null) context.addIssue({ code: 'custom', path: ['salePrice'], message: message('validation.saleNeedsLink') })
  else if (typeof gift.price === 'number' && gift.salePrice >= gift.price) context.addIssue({ code: 'custom', path: ['salePrice'], message: message('validation.saleBelowPrice') })
}

/** Whoever asks confirms first that nobody guarantees the gift will come. */
export const giftCreateSchema = z.strictObject({
  ...giftFields,
  kind: z.enum(GIFT_KINDS).default('item'),
  acknowledgedNoGuarantee: z.literal(true, { error: message('validation.acknowledgeNoGuarantee') }),
}).superRefine((gift, context) => {
  checkAmountRange(gift, context)
  checkGrouping(gift, context)
  // A new gift sent without a link has none (an absent key may skip the link's own transform)
  checkSalePrice({ ...gift, url: gift.url ?? null }, context)
})
export type GiftCreate = z.infer<typeof giftCreateSchema>

export const giftUpdateSchema = z.strictObject({
  name: giftFields.name,
  price: giftFields.price,
  salePrice: giftFields.salePrice,
  url: giftFields.url,
  store: giftFields.store,
  altUrl: giftFields.altUrl,
  altStore: giftFields.altStore,
  notes: giftFields.notes,
  variant: giftFields.variant,
  priority: prioritySchema.optional(),
  categoryId: giftFields.categoryId,
  secondhandOk: z.boolean().optional(),
  received: z.boolean().optional(),
  amountMin: giftFields.amountMin,
  amountMax: giftFields.amountMax,
  quantity: giftFields.quantity,
  partialOk: giftFields.partialOk,
  groupId: giftFields.groupId,
  newGroupName: giftFields.newGroupName,
  newGroupKind: giftFields.newGroupKind,
  partId: giftFields.partId,
  optionalPart: giftFields.optionalPart,
}).superRefine((gift, context) => {
  checkGrouping(gift, context)
  // An edit may leave the link out (it stays as saved): the server checks the price with discount against it
  checkSalePrice({ ...gift, url: undefined }, context)
})
export type GiftUpdate = z.infer<typeof giftUpdateSchema>

/** One giver's part of a money gift: any amount within the range the owner asked for. */
export const moneyPledgeSchema = z.strictObject({
  amount: z.number({ error: message('validation.priceRange') }).int(message('validation.priceRange')).min(0, message('validation.priceRange')),
  note: buildOptionalTextSchema(500, true),
})
export type MoneyPledgeInput = z.infer<typeof moneyPledgeSchema>

export const GIFT_SORT_ORDERS = ['recent', 'priority', 'price_asc', 'price_desc'] as const
export type GiftSortOrder = typeof GIFT_SORT_ORDERS[number]
/** others = the family's gifts, mine = my own, all = both */
export const GIFT_SCOPES = ['others', 'mine', 'all'] as const
export type GiftScope = typeof GIFT_SCOPES[number]

export const giftListQuerySchema = z.object({
  /** Owner's public id (usernames are private) */
  owner: z.string().max(40).transform(value => value.toLowerCase()).optional(),
  search: buildOptionalTextSchema(80),
  categoryId: z.coerce.number().int().positive().optional(),
  maxPrice: z.coerce.number().int().min(0).max(MONEY_MAX_MINOR).optional(),
  sort: z.enum(GIFT_SORT_ORDERS).default('priority'),
  scope: z.enum(GIFT_SCOPES).default('others'),
  /** Only the options of one group */
  group: uuidSchema.optional(),
})
export type GiftListQuery = z.infer<typeof giftListQuerySchema>

const unitsSchema = z.number({ error: message('validation.outOfRange') }).int(message('validation.outOfRange'))
  .min(1, message('validation.outOfRange')).max(MAX_GIFT_QUANTITY, message('validation.outOfRange'))
const cardAmountSchema = z.number({ error: message('validation.priceRange') }).int(message('validation.priceRange'))
  .min(0, message('validation.priceRange')).max(MONEY_MAX_MINOR, message('validation.priceRange'))

/** Taking a gift: how many units (all that are free when missing) or, for a gift card, its amount. */
export const reservationCreateSchema = z.strictObject({
  quantity: unitsSchema.optional(),
  amount: cardAmountSchema.optional(),
})
export type ReservationCreate = z.infer<typeof reservationCreateSchema>

/** Giving units back (?quantity=n): how many (all the giver holds when missing). */
export const reservationReleaseSchema = z.object({
  quantity: z.coerce.number({ error: message('validation.outOfRange') }).pipe(unitsSchema).optional(),
})
export type ReservationRelease = z.infer<typeof reservationReleaseSchema>

export const reservationUpdateSchema = z.strictObject({
  status: z.enum(RESERVATION_STATUSES, { error: message('validation.status') }).optional(),
  note: buildOptionalTextSchema(500, true),
  /** A gift card's amount, at least its minimum (above its maximum the page asks to confirm) */
  amount: cardAmountSchema.optional(),
  /** What the giver really paid for their part (may differ from the asked price); null = the asked price */
  paidAmount: cardAmountSchema.nullable().optional(),
})
export type ReservationUpdate = z.infer<typeof reservationUpdateSchema>

/** Choosing among a group's options: units of each chosen option (together within what the group has left). */
export const groupReservationSchema = z.strictObject({
  picks: z.array(z.strictObject({ giftId: uuidSchema, quantity: unitsSchema }), { error: message('validation.unitsPick') })
    .min(1, message('validation.unitsPick')).max(MAX_GIFT_QUANTITY, message('validation.unitsPick'))
    .refine(picks => new Set(picks.map(pick => pick.giftId)).size === picks.length, message('validation.unitsPick')),
})
export type GroupReservation = z.infer<typeof groupReservationSchema>

export const groupUpdateSchema = z.strictObject({ name: buildTextSchema(120, 1) })
export type GroupUpdate = z.infer<typeof groupUpdateSchema>
/** A group's options in their new order (16.6.1): every option's id once. */
export const groupOrderSchema = z.strictObject({ order: z.array(uuidSchema).min(1).max(100) })

/** Reveal (or hide again) who gives the gift. Turning it on needs an explicit confirmation. */
export const giverRevealSchema = z.strictObject({ reveal: z.boolean(), confirm: z.literal(true).optional() })

/** 16.9.0: the recommended fields a gift was kept without (the owner was told once). */
export const recommendationsSeenSchema = z.strictObject({ fields: z.array(z.enum(['name', 'price', 'link', 'photo', 'category', 'notes', 'variant', 'amountMin', 'store'])).max(9) })
