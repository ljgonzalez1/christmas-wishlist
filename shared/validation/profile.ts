import { REMINDER_LIMITS } from '../domain/gift-reminders'
import { createDeferredMessage as message } from '../i18n/deferred-messages'
import {
  addressSchema, buildOptionalTextSchema, buildSmallIntegerSchema, optionalLocaleSchema, optionalMoneySchema, optionalPersonNameSchema,
  personNameSchema, phoneSchema, z,
} from './primitives'

export const profileFields = {
  givenNames: personNameSchema,
  /** Required by default; the admin may make it optional (checked with the other configurable fields) */
  familyNames: optionalPersonNameSchema,
  nickname: buildOptionalTextSchema(40),
  phone: phoneSchema,
  address: addressSchema,
  addressShared: z.boolean().optional(),
  birthdayDay: buildSmallIntegerSchema(1, 31, message('validation.day')),
  birthdayMonth: buildSmallIntegerSchema(1, 12, message('validation.month')),
  shirtSize: buildOptionalTextSchema(20),
  pantsSize: buildOptionalTextSchema(20),
  shoeSize: buildOptionalTextSchema(20),
  likes: buildOptionalTextSchema(500, true),
  dislikes: buildOptionalTextSchema(500, true),
  budget: optionalMoneySchema,
  /** "Never more than N gift options" (cancels reminder stages asking for N or more) */
  maxGiftOptions: buildSmallIntegerSchema(1, REMINDER_LIMITS.maxPersonalOptions, message('validation.maxGiftOptions')),
  locale: optionalLocaleSchema,
}

interface BirthdayFields {
  birthdayDay?: number | null
  birthdayMonth?: number | null
}

/** Day and month go together: both or neither. */
export function hasConsistentBirthday(fields: BirthdayFields): boolean {
  if (fields.birthdayDay === undefined && fields.birthdayMonth === undefined) return true
  return ((fields.birthdayDay ?? null) === null) === ((fields.birthdayMonth ?? null) === null)
}

export const BIRTHDAY_RULE = { message: message('validation.birthdayPair'), path: ['birthdayDay'] }

export const profileUpdateSchema = z.strictObject({
  ...profileFields, givenNames: profileFields.givenNames.optional(), familyNames: profileFields.familyNames.optional(),
}).refine(hasConsistentBirthday, BIRTHDAY_RULE)
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>

export const displayPreferencesSchema = z.strictObject({
  motion: z.enum(['auto', 'on', 'reduced', 'off']).optional(),
  textScale: z.number().min(0.85).max(1.6).optional(),
  contrast: z.enum(['normal', 'high']).optional(),
  readingFont: z.boolean().optional(),
  readingSpacing: z.boolean().optional(),
  glass: z.boolean().optional(),
})
