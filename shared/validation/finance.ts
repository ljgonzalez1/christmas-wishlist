import { TUNING } from '../config/tuning'
import { buildOptionalTextSchema, isoDateSchema, moneySchema, uuidSchema, z } from './primitives'

export const FINANCE_ENTRY_KINDS = ['income', 'expense'] as const
const BALANCE_LIMIT = TUNING.sharedValidationFinance.BALANCE_LIMIT

export const financeEntryCreateSchema = z.strictObject({
  kind: z.enum(FINANCE_ENTRY_KINDS),
  amount: moneySchema,
  category: buildOptionalTextSchema(40),
  note: buildOptionalTextSchema(300),
  occurredOn: isoDateSchema.optional(),
  giftId: uuidSchema.nullish(),
  extraGiftId: uuidSchema.nullish(),
})
export type FinanceEntryCreate = z.infer<typeof financeEntryCreateSchema>

export const financeEntryUpdateSchema = z.strictObject({
  kind: z.enum(FINANCE_ENTRY_KINDS).optional(),
  amount: moneySchema.optional(),
  category: buildOptionalTextSchema(40),
  note: buildOptionalTextSchema(300),
  occurredOn: isoDateSchema.optional(),
})
export type FinanceEntryUpdate = z.infer<typeof financeEntryUpdateSchema>

/** The initial budget (16.6; null removes it unless the admin requires it). It may be negative (a debt to begin with). */
export const financeSettingsSchema = z.strictObject({
  initialBudget: z.number().int().min(-BALANCE_LIMIT).max(BALANCE_LIMIT).nullable(),
})
