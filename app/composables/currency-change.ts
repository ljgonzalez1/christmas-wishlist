import { getCurrentScope } from 'vue'
import { TUNING } from '#shared/config/tuning'
import { CURRENCY_CODES, CURRENCY_DEFINITIONS, type CurrencyCode } from '#shared/i18n/currencies'
import type { CurrencyQuote } from '#shared/contracts/admin'
import { formatMoney } from '#shared/i18n/money-format'
import { convertMinorUnits } from '#shared/i18n/money-parse'
import { loadPageData } from '~/utils/page-data'
import { readFailureMessage } from '~/utils/failure-message'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'
import { useAdminCurrencyService } from './services'
import { useSiteSettings } from './site-settings'
import { useToast } from './toast'

const RATE_PRECISION = TUNING.appComposablesCurrencyChange.RATE_PRECISION
const SAMPLE_WITHOUT_DECIMALS = TUNING.appComposablesCurrencyChange.SAMPLE_WITHOUT_DECIMALS
const SAMPLE_WITH_DECIMALS = TUNING.appComposablesCurrencyChange.SAMPLE_WITH_DECIMALS

/**
 * The site's single currency. A change takes the rate from a free public API (or typed by hand on an intranet
 * without Internet) and converts every amount. Currencies without decimals (CLP) never show them.
 */
export async function useCurrencyChange() {
  const currencyService = useAdminCurrencyService()
  const settings = useSiteSettings()
  const toast = useToast()
  const { translate, locale } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  // The component's scope, kept across the await (watchers made after it still stop with the page)
  const scope = getCurrentScope()
  const { data: overview, refresh: refreshOverview } = await useAsyncData('admin-currency', () => loadPageData(() => currencyService.fetchCurrencyOverview()))
  const currentCurrency = computed<CurrencyCode>(() => overview.value?.currency ?? settings.value.currency)
  const pickOtherCurrency = (): CurrencyCode => CURRENCY_CODES.find(code => code !== currentCurrency.value) ?? 'USD'
  const targetCurrency = ref<CurrencyCode>(pickOtherCurrency())
  const quote = ref<CurrencyQuote | null>(null)
  const isManual = ref(false)
  const manualRate = ref('')
  const isQuoting = ref(false)
  const isApplying = ref(false)
  const quoteError = ref('')

  const forgetQuote = (): void => {
    quote.value = null
    quoteError.value = ''
  }
  if (scope) scope.run(() => watch(targetCurrency, forgetQuote))
  else watch(targetCurrency, forgetQuote)

  const rate = computed<number | null>(() => {
    if (!isManual.value) return quote.value?.rate ?? null
    const typed = Number(manualRate.value.replace(',', '.'))
    return Number.isFinite(typed) && typed > 0 ? typed : null
  })
  const rateText = computed(() => (rate.value ? String(Number(rate.value.toPrecision(RATE_PRECISION))) : ''))
  const sampleAmount = computed(() => (CURRENCY_DEFINITIONS[currentCurrency.value].exponent === 0 ? SAMPLE_WITHOUT_DECIMALS : SAMPLE_WITH_DECIMALS))
  const previewText = computed(() => {
    if (!rate.value) return ''
    const converted = convertMinorUnits(sampleAmount.value, currentCurrency.value, targetCurrency.value, rate.value)
    return translate('admin.currency.preview', { sample: formatMoney(sampleAmount.value, currentCurrency.value, locale.value), converted: formatMoney(converted, targetCurrency.value, locale.value) })
  })

  async function requestQuote(): Promise<void> {
    isQuoting.value = true
    quoteError.value = ''
    quote.value = null
    try {
      quote.value = await currencyService.fetchQuote(targetCurrency.value)
    }
    catch (error) {
      quoteError.value = translate('admin.currency.quoteFailed', { error: readFailureMessage(error, translate('common.unknownError')) })
      isManual.value = true
    }
    finally {
      isQuoting.value = false
    }
  }

  async function applyCurrencyChange(): Promise<void> {
    if (!rate.value) return
    const isConfirmed = await requestConfirmation({
      title: translate('admin.currency.confirmTitle', { to: targetCurrency.value }),
      message: translate('admin.currency.confirmMsg', { from: currentCurrency.value, rate: rateText.value, to: targetCurrency.value }),
      confirmLabel: translate('admin.currency.apply'), isDanger: true,
    })
    if (!isConfirmed) return
    isApplying.value = true
    try {
      const result = await currencyService.applyCurrencyChange({ currency: targetCurrency.value, rate: rate.value, source: isManual.value ? 'manual' : quote.value?.source ?? 'manual' })
      settings.value = { ...settings.value, currency: targetCurrency.value }
      toast.showSuccess(result.message)
      quote.value = null
      manualRate.value = ''
      await refreshOverview()
      targetCurrency.value = pickOtherCurrency()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
    finally {
      isApplying.value = false
    }
  }

  return { overview, currentCurrency, targetCurrency, quote, isManual, manualRate, isQuoting, isApplying, quoteError, rate, previewText, requestQuote, applyCurrencyChange }
}
