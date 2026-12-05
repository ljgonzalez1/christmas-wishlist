import { MAX_SESSION_DAYS, MIN_SESSION_DAYS, REGISTRATION_MODES } from '../contracts/infrastructure'
import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { LANGUAGES, type Language } from '../i18n/locale-codes'
import { isTimeZone } from '../i18n/time-zone'
import { MAIL_TEMPLATES, MAIL_TRANSPORTS } from '../constants/mail'
import { MONEY_MAX_MINOR } from '../i18n/currencies'
import { CONNECTIVITY_BOUNDS, type ConnectivitySettings } from '../domain/connectivity-settings'
import { EDIT_FIELDS_BY_KIND, listEditRuleChoices, type EditField, type EditRule } from '../domain/gift-edit-rules'
import { FIELD_MODES, GIFT_FIELDS_BY_KIND, type FieldMode } from '../domain/gift-fields'
import { REQUEST_QUESTION_MODES, REQUEST_QUESTIONS, type RequestQuestion } from '../domain/gift-request-modes'
import { isPlausibleMaintenanceEnd } from '../domain/maintenance-timer'
import { QUANTITY_MODES } from '../domain/gift-units'
import { isPhotoMinSide } from '../media/photo-min-side'
import { ACCOUNT_FIELDS, type AccountField } from '../domain/required-fields'
import { sanitizeText } from '../text/sanitize-text'
import { buildOptionalTextSchema, buildTextSchema, currencySchema, emailSchema, localeSchema, z } from './primitives'

function buildModeShape<TField extends string>(fields: readonly TField[]) {
  return z.strictObject(Object.fromEntries(fields.map(field => [field, z.enum(FIELD_MODES)])) as Record<TField, z.ZodEnum<{ [Mode in FieldMode]: Mode }>>)
}

const giftFieldModesSchema = z.strictObject({
  item: buildModeShape(GIFT_FIELDS_BY_KIND.item),
  money: buildModeShape(GIFT_FIELDS_BY_KIND.money),
  giftcard: buildModeShape(GIFT_FIELDS_BY_KIND.giftcard),
})

/** 16.14.0: each question of the step-by-step request, among the modes it offers */
const giftRequestModesSchema = z.strictObject(Object.fromEntries(REQUEST_QUESTIONS.map(question => [
  question, z.enum(REQUEST_QUESTION_MODES[question] as [FieldMode, ...FieldMode[]]),
])) as Record<RequestQuestion, z.ZodEnum<{ [Mode in FieldMode]: Mode }>>)

function buildRuleShape<TField extends EditField>(fields: readonly TField[]) {
  const shape = Object.fromEntries(fields.map(field => [field, z.enum(listEditRuleChoices(field) as [EditRule, ...EditRule[]])]))
  return z.strictObject(shape as Record<TField, z.ZodEnum<{ [Rule in EditRule]: Rule }>>)
}

/** When the owner may still change each field, per kind (16.5) */
const giftEditRulesSchema = z.strictObject({
  item: buildRuleShape(EDIT_FIELDS_BY_KIND.item),
  money: buildRuleShape(EDIT_FIELDS_BY_KIND.money),
  giftcard: buildRuleShape(EDIT_FIELDS_BY_KIND.giftcard),
})

const wholeAmountSchema = z.number({ error: message('validation.priceRange') }).int(message('validation.priceRange'))
  .min(0, message('validation.priceRange')).max(MONEY_MAX_MINOR, message('validation.priceRange'))

/** The starting maximums can never exceed the maximum itself. */
const amountLimitsSchema = z.strictObject({
  maximum: wholeAmountSchema.refine(value => value >= 1, message('validation.priceRange')),
  moneyDefaultMax: wholeAmountSchema,
  giftcardDefaultMax: wholeAmountSchema,
}).superRefine((limits, context) => {
  if (limits.moneyDefaultMax > limits.maximum) context.addIssue({ code: 'custom', path: ['moneyDefaultMax'], message: message('validation.amountOverMaximum') })
  if (limits.giftcardDefaultMax > limits.maximum) context.addIssue({ code: 'custom', path: ['giftcardDefaultMax'], message: message('validation.amountOverMaximum') })
})

function buildBoundedInteger([low, high]: readonly [number, number]) {
  return z.number().int(message('validation.invalid')).min(low, message('validation.outOfRange')).max(high, message('validation.outOfRange'))
}

const connectivitySchema = z.strictObject({
  offlineRetries: buildBoundedInteger(CONNECTIVITY_BOUNDS.offlineRetries),
  offlineRetrySeconds: buildBoundedInteger(CONNECTIVITY_BOUNDS.offlineRetrySeconds),
  offlineMessageMinutes: buildBoundedInteger(CONNECTIVITY_BOUNDS.offlineMessageMinutes),
  instabilitySeconds: buildBoundedInteger(CONNECTIVITY_BOUNDS.instabilitySeconds),
  slowMs: buildBoundedInteger(CONNECTIVITY_BOUNDS.slowMs),
  slowNoticeMinutes: buildBoundedInteger(CONNECTIVITY_BOUNDS.slowNoticeMinutes),
} satisfies Record<keyof ConnectivitySettings, z.ZodNumber>)

const categoryNamesShape = Object.fromEntries(LANGUAGES.map(language => [language, buildTextSchema(40, 1)])) as Record<Language, ReturnType<typeof buildTextSchema>>

export const siteSettingsSchema = z.strictObject({
  registrationMode: z.enum(REGISTRATION_MODES).optional(),
  allowRelease: z.boolean().optional(),
  sessionDays: z.number().int().min(MIN_SESSION_DAYS, message('validation.sessionDays')).max(MAX_SESSION_DAYS, message('validation.sessionDays')).optional(),
  defaultLanguage: z.enum(LANGUAGES).optional(),
  maintenance: z.boolean().optional(),
  maintenanceMessage: buildOptionalTextSchema(300, true),
  /** Maintenance ends by itself at this instant (ISO 8601, future, at most 30 days); null = when the admin says */
  maintenanceUntil: z.string().max(40).refine(value => isPlausibleMaintenanceEnd(value, Date.now()), message('validation.maintenanceUntil')).nullable().optional(),
  eventDate: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, message('validation.eventDate')).optional(),
  announcement: buildOptionalTextSchema(300, true),
  defaultLocale: localeSchema.optional(),
  timeZone: z.string().max(64).refine(isTimeZone, message('validation.timeZone')).optional(),
  allowGiverReveal: z.boolean().optional(),
  ownersSeeClaims: z.boolean().optional(),
  ownersSeeGivers: z.boolean().optional(),
  showClaimedSection: z.boolean().optional(),
  requireEmailCode: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  giftFieldModes: giftFieldModesSchema.optional(),
  giftRequestModes: giftRequestModesSchema.optional(),
  giftEditRules: giftEditRulesSchema.optional(),
  quantityMode: z.enum(QUANTITY_MODES).optional(),
  amountLimits: amountLimitsSchema.optional(),
  connectivity: connectivitySchema.optional(),
  cardBranding: z.boolean().optional(),
  cardCatalog: z.boolean().optional(),
  installButton: z.boolean().optional(),
  installNotice: z.boolean().optional(),
  /** 16.10.2: one of the slider's stops, 32 … 8192 px */
  photoMinSide: z.number().int(message('validation.invalid')).refine(isPhotoMinSide, message('validation.outOfRange')).optional(),
  accountRequiredFields: z.strictObject(Object.fromEntries(ACCOUNT_FIELDS.map(field => [field, z.boolean()])) as Record<AccountField, z.ZodBoolean>).optional(),
})

const localizedNameShape = Object.fromEntries(LANGUAGES.map(language => [language, buildTextSchema(60, 1)])) as Record<Language, ReturnType<typeof buildTextSchema>>
const localizedDescriptionShape = Object.fromEntries(LANGUAGES.map(language => [language, buildTextSchema(300, 1)])) as Record<Language, ReturnType<typeof buildTextSchema>>

/**
 * The site's name and description per language, and what search engines and bots may do. 16.11.1: AI crawlers on
 * their own switch (only when search engines may index it; off by default, also for settings saved before).
 */
export const siteIdentitySchema = z.strictObject({
  name: z.strictObject(localizedNameShape),
  description: z.strictObject(localizedDescriptionShape),
  indexable: z.boolean(),
  blockBots: z.boolean(),
  allowAi: z.boolean().default(false),
})
export type SiteIdentityUpdate = z.infer<typeof siteIdentitySchema>

/** A category has a name per language and an emoji. */
export const categorySchema = z.strictObject({
  names: z.strictObject(categoryNamesShape),
  emoji: buildTextSchema(8, 1),
  sortOrder: z.union([z.number(), z.string()]).transform(Number).refine(value => Number.isInteger(value) && value >= 0 && value <= 1000, message('validation.invalid')).default(100),
})

const hostSchema = z.string().max(253)
  .transform(value => sanitizeText(value))
  .refine(value => value === '' || /^[A-Za-z0-9.-]{1,253}$/.test(value), message('validation.host'))

const webViewUrlSchema = z.union([
  z.literal(''),
  z.string().max(300).url(message('validation.url')).refine(value => /^https?:\/\//.test(value), message('validation.url')),
])

export const mailSettingsSchema = z.strictObject({
  transport: z.enum(MAIL_TRANSPORTS),
  host: hostSchema,
  port: z.number().int().min(1, message('validation.port')).max(65535, message('validation.port')),
  security: z.enum(['starttls', 'tls', 'none']),
  user: buildOptionalTextSchema(254),
  password: z.string().max(512).optional(),
  apiKey: z.string().max(512).optional(),
  fromName: buildTextSchema(80, 1),
  fromAddress: z.union([emailSchema, z.literal('')]).optional(),
  webViewEnabled: z.boolean().optional(),
  webViewBaseUrl: webViewUrlSchema.optional(),
})
export type MailSettingsUpdate = z.infer<typeof mailSettingsSchema>

export const mailNotificationsSchema = z.strictObject({ enabled: z.record(z.enum(MAIL_TEMPLATES), z.boolean()) })
export const mailTestSchema = z.strictObject({ to: emailSchema })

export const currencyQuoteSchema = z.strictObject({ currency: currencySchema })
export const currencyChangeSchema = z.strictObject({
  currency: currencySchema,
  rate: z.number().positive(message('validation.rate')).max(1_000_000, message('validation.rate')),
  source: buildOptionalTextSchema(120),
})
