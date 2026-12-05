import { BIRTHDAY_RULE, hasConsistentBirthday, profileFields } from './profile'
import {
  clientInstanceSchema, emailSchema, loginNameSchema, newUsernameSchema, optionalLocaleSchema, rawPasswordSchema, tokenSchema,
  verificationCodeSchema, z,
} from './primitives'

export const registrationStartSchema = z.strictObject({
  email: emailSchema,
  instanceId: clientInstanceSchema,
  /** Honeypot: must arrive empty */
  website: z.string().max(200).optional(),
  locale: optionalLocaleSchema,
})

export const registrationVerifySchema = z.union([
  z.strictObject({ email: emailSchema, code: verificationCodeSchema }),
  z.strictObject({ token: tokenSchema }),
])

export const registrationCompleteSchema = z.strictObject({
  registrationToken: z.string().min(20).max(2000),
  username: newUsernameSchema,
  password: rawPasswordSchema,
  passwordConfirm: rawPasswordSchema,
  ...profileFields,
}).refine(hasConsistentBirthday, BIRTHDAY_RULE)
export type RegistrationComplete = z.infer<typeof registrationCompleteSchema>

/** Sign-up only: is this username free? Needs the step-2 ticket, so nobody else can probe usernames. */
export const usernameAvailabilitySchema = z.strictObject({
  registrationToken: z.string().min(20).max(2000),
  username: z.string().max(64),
})

export const loginSchema = z.strictObject({ login: loginNameSchema, password: rawPasswordSchema, remember: z.boolean().optional() })
export const forgotPasswordSchema = z.strictObject({ login: loginNameSchema, instanceId: clientInstanceSchema.optional() })
export const passwordResetSchema = z.strictObject({ token: tokenSchema, password: rawPasswordSchema, passwordConfirm: rawPasswordSchema })
export const passwordChangeSchema = z.strictObject({ currentPassword: rawPasswordSchema, password: rawPasswordSchema, passwordConfirm: rawPasswordSchema })
export const linkTokenSchema = z.strictObject({ token: tokenSchema })
export const emailChangeSchema = z.strictObject({ newEmail: emailSchema, password: rawPasswordSchema })
/** Accounts created without e-mail add one with just their password. */
export const emailAdditionSchema = z.strictObject({ email: emailSchema, password: rawPasswordSchema })
export const accountDeletionSchema = z.strictObject({ password: rawPasswordSchema, confirm: z.string().max(40) })
