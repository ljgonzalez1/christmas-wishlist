import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { USER_STATUSES } from '../constants/statuses'
import { PASSWORD_MAX_LENGTH } from '../password/characters'
import { BIRTHDAY_RULE, hasConsistentBirthday, profileFields } from './profile'
import {
  buildOptionalTextSchema, buildSmallIntegerSchema, emailSchema, newUsernameSchema, optionalLocaleSchema, optionalMoneySchema,
  optionalPersonNameSchema, personNameSchema,
  phoneSchema, rawPasswordSchema, z,
} from './primitives'

export const ACCOUNT_ACTIONS = ['approve', 'reject', 'block', 'unblock', 'send_password_reset', 'require_password_change', 'revoke_sessions'] as const
export type AccountAction = typeof ACCOUNT_ACTIONS[number]

export const accountActionSchema = z.strictObject({
  action: z.enum(ACCOUNT_ACTIONS),
  reason: buildOptionalTextSchema(300, true),
})

/** Any password the admin types for a member is checked against the members' policy later. */
const adminChosenPasswordSchema = z.string({ error: message('errors.passwordRequired') })
  .min(1, message('errors.passwordRequired'))
  .max(PASSWORD_MAX_LENGTH * 4)

/** The admin may edit everything but the username; the password only for accounts without e-mail. */
export const accountUpdateSchema = z.strictObject({
  ...profileFields,
  givenNames: profileFields.givenNames.optional(),
  familyNames: profileFields.familyNames.optional(),
  email: z.union([emailSchema, z.null()]).optional(),
  password: adminChosenPasswordSchema.optional(),
  mustChangePassword: z.boolean().optional(),
  adminNotes: buildOptionalTextSchema(1000, true),
}).refine(hasConsistentBirthday, BIRTHDAY_RULE)
export type AccountUpdate = z.infer<typeof accountUpdateSchema>

/** Accounts created by the admin need names, a valid username and a password (which follows the policy). */
export const accountCreateSchema = z.strictObject({
  username: newUsernameSchema,
  password: adminChosenPasswordSchema,
  mustChangePassword: z.boolean().default(false),
  email: z.union([emailSchema, z.null()]).optional(),
  givenNames: personNameSchema,
  familyNames: optionalPersonNameSchema,
  nickname: buildOptionalTextSchema(40),
  phone: phoneSchema,
  locale: optionalLocaleSchema,
  birthdayDay: buildSmallIntegerSchema(1, 31, message('validation.day')),
  birthdayMonth: buildSmallIntegerSchema(1, 12, message('validation.month')),
  budget: optionalMoneySchema,
  notifyByEmail: z.boolean().default(true),
}).refine(hasConsistentBirthday, BIRTHDAY_RULE)
export type AccountCreate = z.infer<typeof accountCreateSchema>

export const accountListQuerySchema = z.object({
  status: z.enum([...USER_STATUSES, 'all']).default('all'),
  search: buildOptionalTextSchema(80),
})

/** The admin's own password: current + new + confirmation (any password of at least one character). */
export const adminPasswordSchema = z.strictObject({
  currentPassword: rawPasswordSchema,
  password: adminChosenPasswordSchema,
  passwordConfirm: z.string().max(PASSWORD_MAX_LENGTH * 4),
})

/** The admin may also remove its e-mail (null): system alerts then only appear in the panel. */
export const adminEmailSchema = z.strictObject({ newEmail: z.union([emailSchema, z.null()]), currentPassword: rawPasswordSchema })

/** The admin renames its own login with its password (members keep theirs: they choose it when signing up). */
export const adminUsernameSchema = z.strictObject({ newUsername: newUsernameSchema, currentPassword: rawPasswordSchema })
