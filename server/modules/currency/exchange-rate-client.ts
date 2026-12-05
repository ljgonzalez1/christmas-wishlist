import { TUNING } from '#shared/config/tuning'
import type { CurrencyQuote } from '#shared/contracts/admin'
import type { CurrencyCode } from '#shared/i18n/currencies'
import { getAppConfig } from '#server/core/config/app-config'
import { describeError, logger } from '#server/core/logging/logger'

/**
 * Exchange rates from free public APIs (no key), tried in order with a timeout. Without Internet (an intranet)
 * nothing answers and the admin types the rate in.
 */
const MAX_RATE = 1e7
const MIN_RATE = 1e-7
const REQUEST_TIMEOUT_MS = TUNING.serverModulesCurrencyExchangeRateClient.REQUEST_TIMEOUT_MS
const MAX_BODY_LENGTH = TUNING.serverModulesCurrencyExchangeRateClient.MAX_BODY_LENGTH

interface ParsedRate {
  rate: number
  date: string
}

type LooseRecord = Partial<Record<string, unknown>>

function readRecord(value: unknown): LooseRecord | null {
  return value && typeof value === 'object' ? value as LooseRecord : null
}

export function isSaneRate(rate: number): boolean {
  return Number.isFinite(rate) && rate >= MIN_RATE && rate <= MAX_RATE
}

/** open.er-api.com: { rates: { USD: 0.0011 }, time_last_update_utc } */
function parseRatesTable(body: LooseRecord, to: CurrencyCode): ParsedRate | null {
  const rate = readRecord(body.rates)?.[to]
  if (typeof rate !== 'number') return null
  const date = typeof body.time_last_update_utc === 'string' ? new Date(body.time_last_update_utc) : new Date()
  return { rate, date: (Number.isNaN(date.getTime()) ? new Date() : date).toISOString() }
}

/** fawazahmed0/currency-api: { date: '2026-11-23', clp: { usd: 0.0011 } } */
function parseNestedTable(body: LooseRecord, from: CurrencyCode, to: CurrencyCode): ParsedRate | null {
  const rate = readRecord(body[from.toLowerCase()])?.[to.toLowerCase()]
  if (typeof rate !== 'number') return null
  const isDate = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
  return { rate, date: isDate ? `${body.date as string}T00:00:00.000Z` : new Date().toISOString() }
}

function parseRate(json: unknown, from: CurrencyCode, to: CurrencyCode): ParsedRate | null {
  const body = readRecord(json)
  if (!body) return null
  return body.rates ? parseRatesTable(body, to) : parseNestedTable(body, from, to)
}

function buildSourceUrls(from: CurrencyCode): URL[] {
  return getAppConfig().EXCHANGE_API_URLS.split(',').map(template => template.trim()).filter(Boolean).flatMap((template) => {
    try {
      const url = new URL(template.replaceAll('{from}', from).replaceAll('{from_lower}', from.toLowerCase()))
      return url.protocol === 'https:' || url.protocol === 'http:' ? [url] : []
    }
    catch {
      return []
    }
  })
}

async function askSource(url: URL, from: CurrencyCode, to: CurrencyCode): Promise<ParsedRate | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), headers: { accept: 'application/json' }, redirect: 'follow' })
  if (!response.ok || Number(response.headers.get('content-length') ?? 0) > MAX_BODY_LENGTH) return null
  const text = await response.text()
  return text.length > MAX_BODY_LENGTH ? null : parseRate(JSON.parse(text), from, to)
}

/** The from → to rate, or null when no source answers. */
export async function fetchExchangeRate(from: CurrencyCode, to: CurrencyCode): Promise<CurrencyQuote | null> {
  for (const url of buildSourceUrls(from)) {
    try {
      const parsed = await askSource(url, from, to)
      if (parsed && isSaneRate(parsed.rate)) return { from, to, rate: parsed.rate, source: url.hostname, date: parsed.date }
    }
    catch (error) {
      logger.warn('exchange rate source failed', { source: url.hostname, error: describeError(error) })
    }
  }
  return null
}
