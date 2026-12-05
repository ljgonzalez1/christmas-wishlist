import { removeHiddenCharacters } from '#shared/text/invisible-characters'

/**
 * The layer between the code and the database driver: every text value bound to a query (template parameters,
 * insert/update helpers, JSON documents) loses control and invisible characters before it is sent. Statement text,
 * identifiers and binary values are never touched. The database cleans again on write (clean_text_columns).
 */
const MAX_JSON_DEPTH = 32

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** A JSON document with every string cleaned (deeper than 32 levels it is left as it is). */
export function cleanJsonDocument(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) return value
  if (typeof value === 'string') return removeHiddenCharacters(value)
  if (Array.isArray(value)) return value.map(item => cleanJsonDocument(item, depth + 1))
  if (!isPlainRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cleanJsonDocument(item, depth + 1)]))
}

/** A bound value: text cleaned, arrays of text cleaned, records (helpers) cleaned one level; the rest as it is. */
export function cleanQueryParameter(value: unknown): unknown {
  if (typeof value === 'string') return removeHiddenCharacters(value)
  if (Array.isArray(value)) return value.map(item => (typeof item === 'string' || isPlainRecord(item) ? cleanQueryParameter(item) : item))
  if (!isPlainRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === 'string' ? removeHiddenCharacters(item) : item]))
}

function isTemplateCall(args: unknown[]): boolean {
  const [strings] = args
  return Array.isArray(strings) && Object.prototype.hasOwnProperty.call(strings, 'raw')
}

function cleanCallArguments(args: unknown[]): unknown[] {
  if (isTemplateCall(args)) return [args[0], ...args.slice(1).map(cleanQueryParameter)]
  // sql(record), sql(records, ...columns): the records are values, the column names identifiers
  const [first, ...rest] = args
  return typeof first === 'string' ? args : [cleanQueryParameter(first), ...rest]
}

type TransactionCallback = (transaction: unknown) => unknown

/** begin()/savepoint(): the transaction's own query function is guarded too. */
function guardTransactionStarter(starter: (...args: unknown[]) => unknown): (...args: unknown[]) => unknown {
  return (...args: unknown[]) => {
    const guardedArgs = args.map(arg => (typeof arg === 'function' ? (transaction: unknown) => (arg as TransactionCallback)(guardQueries(transaction)) : arg))
    return starter(...guardedArgs)
  }
}

type QueryFunction = ((...args: unknown[]) => unknown) & Record<PropertyKey, unknown>

const QUERY_GUARD: ProxyHandler<QueryFunction> = {
  apply: (target, thisArgument: unknown, args: unknown[]) => Reflect.apply(target, thisArgument, cleanCallArguments(args)),
  get: (target, property) => {
    const member = target[property]
    if (typeof member !== 'function') return member
    if (property === 'begin' || property === 'savepoint') return guardTransactionStarter((member as (...args: unknown[]) => unknown).bind(target))
    if (property === 'json') return (document: unknown) => (member as (value: unknown) => unknown).call(target, cleanJsonDocument(document))
    return member
  },
}

/** The driver's query function with every bound value cleaned (types unchanged). */
export function guardQueries<TSql>(sql: TSql): TSql {
  if (typeof sql !== 'function') return sql
  return new Proxy(sql as unknown as QueryFunction, QUERY_GUARD) as unknown as TSql
}
