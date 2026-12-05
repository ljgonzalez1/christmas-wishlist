/**
 * Zod building blocks shared by client and server. Messages are deferred dictionary keys
 * ("validation.tooLong::{max}") translated by whoever shows them. Amounts travel as integers in minor units.
 */
import { VERIFICATION_CODE_LENGTH } from '../constants/limits'
import { z } from 'zod'
import { CURRENCY_CODES, MONEY_MAX_MINOR } from '../i18n/currencies'
import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { LOCALE_CODES } from '../i18n/locale-codes'
import { validateAddress } from '../domain/address'
import { PASSWORD_MAX_LENGTH } from '../password/characters'
import { isValidEmail, sanitizeEmail } from '../text/email'
import { CLIENT_INSTANCE_PATTERN, TOKEN_PATTERN } from '../text/identifiers'
import { countCharacters, sanitizeText } from '../text/sanitize-text'
import { sanitizeUrl } from '../text/url'
import { IMPERSONATING_USERNAMES, isValidUsername, sanitizeUsername } from '../text/username'

// No JIT: zod otherwise probes `new Function('')`, which the Content-Security-Policy (no 'unsafe-eval') blocks.
z.config({ jitless: true })

export function buildTextSchema(max: number, min = 1, multiline = false) {
  return z.string({ error: message('validation.text') })
    .max(max * 4 + 64, message('validation.tooLong', { max }))
    .transform(value => sanitizeText(value, { multiline }))
    .refine(value => countCharacters(value) >= min, min <= 1 ? message('validation.required') : message('validation.tooShort', { min }))
    .refine(value => countCharacters(value) <= max, message('validation.tooLong', { max }))
}

/**
 * A person's given or family names: spaces trimmed and collapsed, then letters of any alphabet with single spaces,
 * apostrophes, hyphens or dots between them ("María José", "O'Brien", "Jean-Luc", "J. R."). No digits or symbols.
 */
const PERSON_NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u
const PERSON_NAME_MAX = 60

function isPersonName(value: string): boolean {
  return PERSON_NAME_PATTERN.test(value)
}

export const personNameSchema = z.string({ error: message('validation.required') })
  .max(PERSON_NAME_MAX * 4 + 64, message('validation.tooLong', { max: PERSON_NAME_MAX }))
  .transform(value => sanitizeText(value))
  .refine(value => value.length > 0, message('validation.required'))
  .refine(value => countCharacters(value) <= PERSON_NAME_MAX, message('validation.tooLong', { max: PERSON_NAME_MAX }))
  .refine(isPersonName, message('validation.personName'))

/** Same rules when the admin made the field optional: blank becomes null. */
export const optionalPersonNameSchema = z.union([z.string(), z.null(), z.undefined()])
  .transform(value => (typeof value === 'string' ? sanitizeText(value) : ''))
  .refine(value => countCharacters(value) <= PERSON_NAME_MAX, message('validation.tooLong', { max: PERSON_NAME_MAX }))
  .refine(value => value === '' || isPersonName(value), message('validation.personName'))
  .transform(value => (value === '' ? null : value))
  .optional()

/** Optional text: '' and missing become null. */
export function buildOptionalTextSchema(max: number, multiline = false) {
  return z.union([z.string(), z.null(), z.undefined()])
    .transform(value => (typeof value === 'string' ? sanitizeText(value, { multiline }) : ''))
    .refine(value => countCharacters(value) <= max, message('validation.tooLong', { max }))
    .transform(value => (value === '' ? null : value))
    .optional()
}

export function buildSmallIntegerSchema(min: number, max: number, errorMessage: string) {
  return z.union([z.number(), z.string(), z.null(), z.undefined()])
    .transform(value => (value === null || value === undefined || value === '' ? null : Number(value)))
    .refine(value => value === null || (Number.isInteger(value) && value >= min && value <= max), errorMessage)
    .optional()
}

export const emailSchema = z.string({ error: message('validation.required') })
  .max(320, message('validation.email'))
  .transform(sanitizeEmail)
  .refine(isValidEmail, message('validation.email'))

export const usernameSchema = z.string({ error: message('validation.required') })
  .max(64, message('validation.username'))
  .transform(sanitizeUsername)
  .refine(isValidUsername, message('validation.username'))

/** The names of paths are checked by the server with the build's and the network's paths (reserved-segments) */
export const newUsernameSchema = usernameSchema.refine(username => !IMPERSONATING_USERNAMES.has(username), message('validation.usernameReserved'))

/** The password is validated as typed, never transformed. */
export const rawPasswordSchema = z.string({ error: message('validation.required') })
  .min(1, message('validation.required'))
  .max(PASSWORD_MAX_LENGTH * 4, message('validation.tooLong', { max: PASSWORD_MAX_LENGTH }))

/** Username or e-mail; a leading "@" is tolerated (e-mails never start with one). */
export const loginNameSchema = z.string({ error: message('validation.required') })
  .max(320)
  .transform(value => sanitizeText(value).toLowerCase().replace(/^@+/, ''))
  .refine(value => value.length >= 3, message('validation.required'))

/** Amount in minor units (integer ≥ 1). */
export const moneySchema = z.number({ error: message('validation.priceRange') })
  .int(message('validation.priceRange'))
  .min(1, message('validation.priceRange'))
  .max(MONEY_MAX_MINOR, message('validation.priceRange'))

export const optionalMoneySchema = z.union([z.number(), z.null(), z.undefined()])
  .refine(value => value === null || value === undefined || (Number.isInteger(value) && value >= 0 && value <= MONEY_MAX_MINOR), message('validation.priceRange'))
  .transform(value => (value === undefined ? null : value))
  .optional()

export const urlSchema = z.union([z.string(), z.null(), z.undefined()])
  .transform((value, context) => {
    if (value === null || value === undefined || value.trim() === '') return null
    const url = sanitizeUrl(value)
    if (url) return url
    context.addIssue({ code: 'custom', message: message('validation.url') })
    return z.NEVER
  })
  .optional()

/** Phone already normalised to E.164 by the client. */
export const phoneSchema = z.union([z.string(), z.null(), z.undefined()])
  .transform(value => (typeof value === 'string' ? value.replace(/[\s().-]/g, '') : ''))
  .refine(value => value === '' || /^\+[1-9]\d{7,14}$/.test(value), message('validation.phone', { example: '+56 9 1234 5678' }))
  .transform(value => (value === '' ? null : value))
  .optional()

export const addressSchema = z.unknown()
  .transform((value, context) => {
    const validation = validateAddress(value)
    for (const [field, errorMessage] of Object.entries(validation.errors)) context.addIssue({ code: 'custom', message: errorMessage, path: [field] })
    return validation.address
  })
  .optional()

export const localeSchema = z.enum(LOCALE_CODES, { error: message('validation.locale') })
export const optionalLocaleSchema = z.union([localeSchema, z.null(), z.undefined()]).optional()
export const currencySchema = z.enum(CURRENCY_CODES, { error: message('validation.currency') })

export const tokenSchema = z.string().regex(TOKEN_PATTERN, message('validation.invalidLink'))
export const clientInstanceSchema = z.string().regex(CLIENT_INSTANCE_PATTERN, message('validation.instance'))
export const verificationCodeSchema = z.string().max(32)
  .transform(value => value.replace(/\D/g, ''))
  .refine(value => value.length === VERIFICATION_CODE_LENGTH, message('validation.code'))

/** Percentages as basis points: 0–10000 (= 0–100 % with two decimals). */
export const basisPointsSchema = z.number({ error: message('validation.percent') })
  .int(message('validation.percent'))
  .min(0, message('validation.percent'))
  .max(10000, message('validation.percent'))

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message('validation.date'))
export const uuidSchema = z.string().uuid()

export { z }
