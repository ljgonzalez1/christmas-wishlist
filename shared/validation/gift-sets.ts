import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { MAX_GIFT_QUANTITY } from '../domain/gift-units'
import { MONEY_MAX_MINOR } from '../i18n/currencies'
import { buildOptionalTextSchema, uuidSchema, z } from './primitives'

/**
 * Combined gifts (sets: 16.8.0; alternatives with units: 16.9.0): how the owner makes one (its parts in order, each
 * with its alternatives — one element or several sharing the units — and how many alternatives are given) and what a
 * giver chooses (how many sets, and the units of each element for one set). Pages of 16.8.0 sent a part's elements
 * directly (each its own alternative of one unit) and the ticked elements: both are still understood. 16.11.1: a part
 * may ask for 0 at least (an optional part, "maybe D"); a combined gift keeps at least one part that always goes.
 */
export const SET_PICK_MAX = 20
export const SET_PARTS_MAX = 50
export const SET_UNITS_MAX = 20

const countSchema = (max: number, min = 1) => z.number({ error: message('validation.outOfRange') }).int(message('validation.outOfRange'))
  .min(min, message('validation.outOfRange')).max(max, message('validation.outOfRange'))
const giftIdsSchema = z.array(uuidSchema).min(1).max(SET_PICK_MAX * 5)

const alternativeSchema = z.strictObject({ units: countSchema(SET_UNITS_MAX), giftIds: giftIdsSchema })

export const setStructureSchema = z.strictObject({
  kind: z.enum(['options', 'set']),
  parts: z.array(z.strictObject({
    label: buildOptionalTextSchema(120),
    pickMin: countSchema(SET_PICK_MAX, 0),
    pickMax: countSchema(SET_PICK_MAX),
    alternatives: z.array(alternativeSchema).min(1).max(SET_PICK_MAX * 5).optional(),
    giftIds: giftIdsSchema.optional(),
  }).refine(part => !!part.alternatives !== !!part.giftIds, { message: message('validation.outOfRange') })
    .transform(part => ({
      label: part.label, pickMin: part.pickMin, pickMax: part.pickMax,
      alternatives: part.alternatives ?? (part.giftIds ?? []).map(giftId => ({ units: 1, giftIds: [giftId] })),
    }))).max(SET_PARTS_MAX).default([]),
  /** 16.10.3: elements taken out of the set (deleted), only while nobody gives it; every other element stays placed */
  removedGiftIds: z.array(uuidSchema).max(SET_PARTS_MAX * SET_PICK_MAX).default([]),
  /** 16.14.0: how many whole sets are asked for, and whether each giver may give some of them (missing: unchanged) */
  quantity: countSchema(MAX_GIFT_QUANTITY).optional(),
  partialOk: z.boolean().optional(),
}).refine(structure => structure.kind !== 'set' || !structure.parts.length || structure.parts.some(part => part.pickMin > 0), {
  path: ['parts'], message: message('validation.setNeedsRequired'),
})
export type SetStructureInput = z.input<typeof setStructureSchema>
export type SetStructure = z.output<typeof setStructureSchema>

export const setClaimSchema = z.strictObject({
  /** How many whole sets (missing: what the set allows by default) */
  sets: z.number({ error: message('validation.outOfRange') }).int(message('validation.outOfRange')).min(1, message('validation.outOfRange'))
    .max(MAX_GIFT_QUANTITY, message('validation.outOfRange')).optional(),
  /** The units of each element for ONE set (alternatives of one element and included parts may be left out) */
  picks: z.array(z.strictObject({ giftId: uuidSchema, units: z.number().int().min(0).max(SET_UNITS_MAX) })).max(SET_PARTS_MAX * SET_PICK_MAX).optional(),
  /** 16.8.0 pages: the elements ticked in the choices */
  chosen: z.array(uuidSchema).max(SET_PARTS_MAX * SET_PICK_MAX).optional(),
  /**
   * 16.14.0: what each money or gift card of the pack is worth, for ONE unit (one card, the money of one pack), inside
   * its range; the reservation keeps the total of its units
   */
  amounts: z.array(z.strictObject({ giftId: uuidSchema, amount: z.number().int().min(0).max(MONEY_MAX_MINOR) })).max(SET_PARTS_MAX * SET_PICK_MAX).optional(),
})
export type SetClaimInput = z.infer<typeof setClaimSchema>
