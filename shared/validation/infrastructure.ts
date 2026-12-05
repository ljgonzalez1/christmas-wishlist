import {
  CORS_MODES, DATABASE_SSL_MODES, MAX_SESSION_DAYS, MIN_SESSION_DAYS, REGISTRATION_MODES, ROTATABLE_KEYS, STORAGE_DRIVERS, SURFACES, type Surface,
} from '../contracts/infrastructure'
import { createDeferredMessage as message } from '../i18n/deferred-messages'
import { removeHiddenCharacters } from '../text/invisible-characters'
import { parseAddressRanges } from '../network/address-ranges'
import { isValidCorsEntry } from '../network/cors'
import { normalizeEndpointEntry } from '../network/endpoints'
import { BUCKET_NAME_PATTERN } from '../network/network-problems'
import { ANY_ORIGIN, normalizeOriginEntry, parseOriginEntry } from '../network/origins'
import { findTemplateProblem, normalizeTemplate } from '../network/paths'
import { emailSchema, localeSchema, newUsernameSchema, optionalPersonNameSchema, personNameSchema, rawPasswordSchema, z } from './primitives'
import { LANGUAGES } from '../i18n/locale-codes'
import { isTimeZone } from '../i18n/time-zone'

const MAX_LIST_ENTRIES = 40
const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_$-]{0,62}$/
const HOST_PATTERN = /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$|^\[?[0-9a-fA-F:.]+\]?$/

const portSchema = z.number({ error: message('validation.port') }).int(message('validation.port')).min(1, message('validation.port')).max(65535, message('validation.port'))
const hostSchema = z.string().trim().max(253).refine(value => HOST_PATTERN.test(value), message('validation.host'))

/** The page hosts: each normalised ("app.example.com" → "https://app.example.com"), host only, no repetitions. */
const frontendListSchema = z.array(z.string().max(300)).max(MAX_LIST_ENTRIES)
  .transform(entries => entries.map(entry => (entry.trim() === ANY_ORIGIN ? ANY_ORIGIN : normalizeOriginEntry(entry))))
  .refine(entries => entries.every(entry => entry !== null), message('validation.origin'))
  .refine(entries => entries.every(entry => entry === ANY_ORIGIN || !parseOriginEntry(entry as string)?.path), message('validation.frontendPath'))
  .transform(entries => [...new Set(entries as string[])])
  .refine(entries => entries.length > 0, message('validation.originRequired'))

/** API or file entries: host + path or a path alone, normalised, in the order written (it is the priority). */
const endpointListSchema = z.array(z.string().max(300)).max(MAX_LIST_ENTRIES)
  .transform(entries => entries.map(normalizeEndpointEntry))
  .refine(entries => entries.every(entry => entry !== null), message('validation.endpoint'))
  .refine(entries => new Set(entries).size === entries.length, message('validation.endpointRepeated'))
  .transform(entries => entries as string[])
  .refine(entries => entries.length > 0, message('validation.originRequired'))

const bucketNameSchema = z.string().trim().toLowerCase().regex(BUCKET_NAME_PATTERN, message('validation.bucket'))

/** The four bucket names (the checks across them and the addresses are in shared/network/network-problems). */
export const storageBucketsSchema = z.strictObject({
  assets: bucketNameSchema,
  profiles: bucketNameSchema,
  gifts: bucketNameSchema,
  app: bucketNameSchema,
}).refine(buckets => new Set(Object.values(buckets)).size === 4, { path: ['app'], message: message('validation.bucketRepeated') })

const proxyListSchema = z.array(z.string().trim().toLowerCase().max(64)).max(MAX_LIST_ENTRIES)
  .transform(entries => [...new Set(entries.filter(Boolean))])
  .refine(entries => parseAddressRanges(entries).invalid.length === 0, message('validation.proxy'))

const cookieDomainSchema = z.string().trim().toLowerCase().max(253)
  .refine(value => value === '' || /^\.?(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(value), message('validation.cookieDomain'))

export const databaseConnectionSchema = z.strictObject({
  host: hostSchema,
  port: portSchema,
  name: z.string().trim().regex(IDENTIFIER_PATTERN, message('validation.identifier')),
  user: z.string().trim().regex(IDENTIFIER_PATTERN, message('validation.identifier')),
  password: z.string().min(1, message('validation.required')).max(200),
  ssl: z.enum(DATABASE_SSL_MODES),
})

/** The panel never sees saved secrets: there an empty password or secret keeps the saved one. */
const databaseReplacementSchema = databaseConnectionSchema.extend({ password: z.string().max(200) })

function buildStorageConnectionSchema(isSecretRequired: boolean) {
  return z.strictObject({
    driver: z.enum(STORAGE_DRIVERS),
    endpoint: z.string().trim().max(300),
    region: z.string().trim().max(64).default(''),
    accessKey: z.string().trim().max(200),
    secretKey: z.string().max(400),
    forcePathStyle: z.boolean(),
    directory: z.string().trim().max(300),
  }).superRefine((storage, context) => {
    if (storage.driver === 'local') {
      if (!storage.directory.startsWith('/')) context.addIssue({ code: 'custom', path: ['directory'], message: message('validation.directory') })
      return
    }
    if (!/^https?:\/\/[^\s/]+(?::\d+)?\/?$/.test(storage.endpoint)) context.addIssue({ code: 'custom', path: ['endpoint'], message: message('validation.url') })
    if (!storage.accessKey) context.addIssue({ code: 'custom', path: ['accessKey'], message: message('validation.required') })
    if (isSecretRequired && !storage.secretKey) context.addIssue({ code: 'custom', path: ['secretKey'], message: message('validation.required') })
  })
}

export const storageConnectionSchema = buildStorageConnectionSchema(true)
const storageReplacementSchema = buildStorageConnectionSchema(false)

const trustedProxiesShape = Object.fromEntries(SURFACES.map(surface => [surface, proxyListSchema])) as Record<Surface, typeof proxyListSchema>

export const networkSettingsSchema = z.strictObject({
  frontendOrigins: frontendListSchema,
  apiEntries: endpointListSchema,
  cdnEntries: endpointListSchema,
  corsMode: z.enum(CORS_MODES),
  corsOrigins: z.array(z.string().trim().toLowerCase().max(300)).max(MAX_LIST_ENTRIES)
    .refine(entries => entries.every(isValidCorsEntry), message('validation.corsEntry')),
  trustedProxies: z.strictObject(trustedProxiesShape),
  cookieDomain: cookieDomainSchema,
  userPathTemplate: z.string().max(200)
    .refine(value => findTemplateProblem(value) === null, message('validation.userPathTemplate'))
    .transform(normalizeTemplate),
}).superRefine((network, context) => {
  if (network.corsMode === 'custom' && network.corsOrigins.length === 0) {
    context.addIssue({ code: 'custom', path: ['corsOrigins'], message: message('validation.originRequired') })
  }
})

export const accessSettingsSchema = z.strictObject({
  registrationMode: z.enum(REGISTRATION_MODES),
  allowRelease: z.boolean(),
  requireEmailCode: z.boolean(),
  showClaimedSection: z.boolean(),
  ownersSeeClaims: z.boolean(),
  allowGiverReveal: z.boolean(),
  sessionDays: z.number({ error: message('validation.sessionDays') }).int(message('validation.sessionDays'))
    .min(MIN_SESSION_DAYS, message('validation.sessionDays')).max(MAX_SESSION_DAYS, message('validation.sessionDays')),
})

export const localeSettingsSchema = z.strictObject({
  structureLocale: localeSchema,
  defaultLocale: localeSchema,
  defaultLanguage: z.enum(LANGUAGES),
  timeZone: z.string().max(64).refine(isTimeZone, message('validation.timeZone')),
})

/** The administrator created by the setup. Its password follows no policy (only the admin may skip it). */
export const setupAdministratorSchema = z.strictObject({
  username: newUsernameSchema,
  password: z.string().min(1, message('validation.required')).max(1024),
  passwordConfirm: z.string().max(1024),
  givenNames: personNameSchema,
  familyNames: optionalPersonNameSchema,
  email: emailSchema,
}).refine(admin => admin.password === admin.passwordConfirm, { path: ['passwordConfirm'], message: message('password.issueMismatch') })

export const setupCodeSchema = z.strictObject({ code: z.string().trim().toUpperCase().max(32) })

/** The app's own keys (the database and storage keys are part of their steps). */
export const SETUP_EDITABLE_KEYS = ['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY'] as const

export const setupKeysSchema = z.strictObject({
  values: z.partialRecord(z.enum(SETUP_EDITABLE_KEYS), z.string().trim().min(32, message('validation.keyLength')).max(400)),
})

export const connectionTestSchema = z.strictObject({ connection: databaseConnectionSchema })
/** The setup's test creates the four buckets it names (the setup would at its end anyway) */
export const storageTestSchema = z.strictObject({ connection: storageConnectionSchema, buckets: storageBucketsSchema })

// Set on the server with ALTER ROLE: invisible characters would be cleaned on the way and lock the app out
const newDatabasePasswordSchema = z.string().min(16, message('validation.databasePassword')).max(200)
  .refine(value => removeHiddenCharacters(value) === value, message('validation.hiddenCharacters')).optional()

export const databaseSaveSchema = z.strictObject({
  connection: databaseConnectionSchema,
  /** The connection works with the current password; also set this one on the server */
  newPassword: newDatabasePasswordSchema,
})

export const databaseReplacementTestSchema = z.strictObject({ connection: databaseReplacementSchema })
export const storageReplacementTestSchema = z.strictObject({ connection: storageReplacementSchema })
/** Changing where the data or the photos live, or the addresses, asks for the admin's password again. */
const confirmationShape = { currentPassword: rawPasswordSchema.min(1, message('validation.required')) }
export const databaseUpdateSchema = z.strictObject({ connection: databaseReplacementSchema, newPassword: newDatabasePasswordSchema, ...confirmationShape })
export const storageUpdateSchema = z.strictObject({ connection: storageReplacementSchema, ...confirmationShape })

/** Everything the last setup step saves at once (database, keys and mail were saved by their own steps). */
export const setupFinishSchema = z.strictObject({
  locale: localeSettingsSchema,
  administrator: setupAdministratorSchema,
  network: networkSettingsSchema,
  storage: storageConnectionSchema,
  buckets: storageBucketsSchema,
  access: accessSettingsSchema,
})
export type SetupFinish = z.infer<typeof setupFinishSchema>

export const networkUpdateSchema = z.strictObject({ network: networkSettingsSchema, ...confirmationShape })

/** A new value for one of the site's keys: typed (≥ 32 characters, no hidden ones) or empty to generate a random one. */
export const keyRotationSchema = z.strictObject({
  name: z.enum(ROTATABLE_KEYS),
  value: z.union([
    z.literal(''),
    z.string().trim().min(32, message('validation.keyLength')).max(400).refine(value => removeHiddenCharacters(value) === value, message('validation.hiddenCharacters')),
  ]),
  ...confirmationShape,
})
