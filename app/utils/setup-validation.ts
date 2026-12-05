import type { z } from 'zod'
import { mailSettingsSchema } from '#shared/validation/admin-site'
import { collectFieldErrors } from '#shared/validation/field-errors'
import {
  accessSettingsSchema, databaseConnectionSchema, localeSettingsSchema, networkSettingsSchema, setupAdministratorSchema, storageBucketsSchema,
  storageConnectionSchema,
} from '#shared/validation/infrastructure'
import { describeNetworkProblems, findNetworkProblems } from '#shared/network/network-problems'
import type { SetupValues } from '~/composables/setup-values'
import type { SetupStep } from './setup-steps'

/**
 * What stops a setup step from going on: the same schemas the server applies, limited to that step's fields.
 * Messages are deferred dictionary keys (the screen translates them).
 */
const NETWORK_FIELDS: Partial<Record<SetupStep, string[]>> = {
  frontend: ['frontendOrigins'], api: ['apiEntries'], storage: ['cdnEntries', 'buckets'],
  proxies: ['trustedProxies', 'cookieDomain'], cors: ['corsMode', 'corsOrigins'], paths: ['userPathTemplate'],
}
const KEY_MIN_LENGTH = 32
const NEW_PASSWORD_MIN_LENGTH = 16

function parseProblems(schema: z.ZodType, value: unknown): Record<string, string> {
  const parsed = schema.safeParse(value)
  return parsed.success ? {} : collectFieldErrors(parsed.error)
}

function keepFields(problems: Record<string, string>, fields: string[]): Record<string, string> {
  return Object.fromEntries(Object.entries(problems).filter(([field]) => fields.some(name => field === name || field.startsWith(`${name}.`))))
}

function listKeyProblems(values: SetupValues): Record<string, string> {
  return Object.fromEntries(Object.entries(values.keys).filter(([, value]) => value.trim().length < KEY_MIN_LENGTH).map(([name]) => [name, 'validation.keyLength']))
}

function listDatabaseProblems(values: SetupValues): Record<string, string> {
  const problems = parseProblems(databaseConnectionSchema, values.database)
  if (values.changeDatabasePassword && values.newDatabasePassword.length < NEW_PASSWORD_MIN_LENGTH) problems.newPassword = 'validation.databasePassword'
  return problems
}

/**
 * The same address checks the server makes before installing (paths that clash, paths the site itself uses, at
 * least one API entry a browser can call…), with the build's own paths.
 */
function listAddressProblems(values: SetupValues, buildSegments: readonly string[]): Record<string, string> {
  const syntax = parseProblems(networkSettingsSchema, values.network)
  if (Object.keys(syntax).length) return syntax
  return { ...describeNetworkProblems(findNetworkProblems(values.network, values.buckets, buildSegments), ''), ...parseProblems(storageBucketsSchema, values.buckets) }
}

export function listSetupProblems(step: SetupStep, values: SetupValues, buildSegments: readonly string[] = []): Record<string, string> {
  const networkFields = NETWORK_FIELDS[step]
  const networkProblems = networkFields ? keepFields(listAddressProblems(values, buildSegments), networkFields) : {}
  if (step === 'locale' || step === 'language') return parseProblems(localeSettingsSchema, values.locale)
  if (step === 'keys') return listKeyProblems(values)
  if (step === 'database') return listDatabaseProblems(values)
  if (step === 'admin') return parseProblems(setupAdministratorSchema, values.admin)
  if (step === 'storage') return { ...parseProblems(storageConnectionSchema, values.storage), ...networkProblems }
  if (step === 'mail') return parseProblems(mailSettingsSchema, values.mail)
  if (step === 'access') return parseProblems(accessSettingsSchema, values.access)
  return networkProblems
}
