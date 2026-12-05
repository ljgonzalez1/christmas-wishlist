import { TUNING } from '#shared/config/tuning'
import type { CurrencyChangeRecord, CurrencyOverview, CurrencyQuote } from '#shared/contracts/admin'
import { CURRENCY_DEFINITIONS, isCurrencyCode, MONEY_MAX_MINOR, type CurrencyCode } from '#shared/i18n/currencies'
import { sanitizeText } from '#shared/text/sanitize-text'
import { getDatabase, type Transaction } from '#server/core/database/connection'
import { ConflictError, UnprocessableContentError, UpstreamError } from '#server/core/errors/app-errors'
import { rescaleAccountAmounts, listActiveMembers } from '../accounts/account-repository'
import type { AuditActor } from '../audit/audit-actions'
import { recordAudit } from '../audit/audit-service'
import { rescaleExtraGiftPrices } from '../extra-gifts/extra-gift-repository'
import { rescaleFinanceAmounts } from '../finance/finance-repository'
import { rescaleGiftPrices, rescaleMoneyRequests } from '../gifts/gift-rescale-repository'
import { buildAccountRecipient } from '../mail/mail-recipients'
import { queueMail } from '../mail/mail-sender'
import { buildCurrencyChangedMail } from '../mail/messages/system-mails'
import { clearSiteSettingsCache, getSiteSettings, saveCurrencySetting } from '../settings/site-settings-service'
import { fetchExchangeRate, isSaneRate } from './exchange-rate-client'
import { countStoredAmounts, insertCurrencyChange, listCurrencyChanges, lockAmountTables, lockCurrencyChanges, readStoredCurrency, type CurrencyChangeRow } from './currency-repository'

const HISTORY_SIZE = TUNING.serverModulesCurrencyCurrencyService.HISTORY_SIZE

function readCurrency(code: string): CurrencyCode {
  return isCurrencyCode(code) ? code : 'CLP'
}

function mapToChangeRecord(row: CurrencyChangeRow): CurrencyChangeRecord {
  return {
    id: row.id, from: readCurrency(row.fromCode), to: readCurrency(row.toCode), rate: Number(row.rate),
    source: row.source ? sanitizeText(row.source) : null, converted: row.converted, createdAt: row.createdAt.toISOString(),
  }
}

export async function getCurrencyOverview(): Promise<CurrencyOverview> {
  const [settings, history] = await Promise.all([getSiteSettings(), listCurrencyChanges(getDatabase(), HISTORY_SIZE)])
  return { currency: settings.currency, history: history.map(mapToChangeRecord) }
}

/** @throws UpstreamError when no public source answers (the admin then types the rate). */
export async function quoteCurrencyChange(to: CurrencyCode): Promise<CurrencyQuote> {
  const { currency } = await getSiteSettings()
  if (currency === to) throw new ConflictError('errors.currencySame')
  const quote = await fetchExchangeRate(currency, to)
  if (!quote) throw new UpstreamError('errors.rateUnavailable')
  return quote
}

/** Factor for amounts in minor units: rate × 10^(target decimals − source decimals). */
export function computeMinorUnitFactor(from: CurrencyCode, to: CurrencyCode, rate: number): number {
  const shift = CURRENCY_DEFINITIONS[to].exponent - CURRENCY_DEFINITIONS[from].exponent
  return Number((rate * 10 ** shift).toPrecision(12))
}

async function convertEveryAmount(transaction: Transaction, factor: number): Promise<void> {
  await rescaleGiftPrices(transaction, factor, MONEY_MAX_MINOR)
  await rescaleMoneyRequests(transaction, factor, MONEY_MAX_MINOR)
  await rescaleExtraGiftPrices(transaction, factor, MONEY_MAX_MINOR)
  await rescaleAccountAmounts(transaction, factor, MONEY_MAX_MINOR)
  await rescaleFinanceAmounts(transaction, factor, MONEY_MAX_MINOR)
}

async function tellMembers(from: CurrencyCode, to: CurrencyCode, rate: number): Promise<void> {
  const rateText = String(Number(rate.toPrecision(8)))
  for (const member of await listActiveMembers(getDatabase())) {
    if (member.email) queueMail(buildCurrencyChangedMail(buildAccountRecipient(member), { from, to, rateText }))
  }
}

interface AppliedChange {
  from: CurrencyCode
  converted: number
}

/**
 * Converts every stored amount (gifts, pledges, gift card amounts, extra gifts, budgets, balances, ledger, the amount
 * limits) and changes the site's currency in
 * one transaction. Order matters: take the conversion lock, block writes to the amount tables, THEN read the
 * current currency from the database (never from a cache), so two changes at once can never convert twice.
 * Split shares are percentages: nothing to convert.
 */
export async function applyCurrencyChange(to: CurrencyCode, rate: number, source: string | null, actor: AuditActor): Promise<void> {
  if (!isSaneRate(rate)) throw new UnprocessableContentError('errors.rateUnavailable')
  const change = await getDatabase().begin(async (transaction): Promise<AppliedChange> => {
    await lockCurrencyChanges(transaction)
    await lockAmountTables(transaction)
    const from = readCurrency((await readStoredCurrency(transaction)) ?? (await getSiteSettings()).currency)
    if (from === to) throw new ConflictError('errors.currencySame')
    const converted = await countStoredAmounts(transaction)
    const factor = computeMinorUnitFactor(from, to, rate)
    await convertEveryAmount(transaction, factor)
    await saveCurrencySetting(transaction, from, to, factor)
    await insertCurrencyChange(transaction, {
      from, to, rate, source: source ? sanitizeText(source).slice(0, 80) || null : null, converted, actorId: actor.actorId,
    })
    return { from, converted }
  })
  clearSiteSettingsCache()
  await recordAudit(actor, 'currency_changed', { type: 'settings', id: 'currency' }, { from: change.from, to, rate, converted: change.converted })
  await tellMembers(change.from, to, rate)
}
