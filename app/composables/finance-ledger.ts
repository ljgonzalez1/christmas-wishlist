import type { FinanceEntry, FinanceEntryKind } from '#shared/contracts/spending'
import { formatIsoDate } from '#shared/i18n/date-format'
import { financeEntryCreateSchema } from '#shared/validation/finance'
import { readFailureMessage } from '~/utils/failure-message'
import { useNow } from './clock'
import { useConfirmDialog } from './confirm-dialog'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useFinanceService } from './services'
import { useToast } from './toast'

export interface LedgerEntryValues {
  /** '' = a new entry */
  id: string
  kind: FinanceEntryKind
  amount: number | null
  category: string
  note: string
  occurredOn: string
}

/** The simple income/expense ledger: one form to add or edit entries, and deletion. `onChanged` reloads the page data. */
export function useFinanceLedger(onChanged: () => Promise<void>) {
  const financeService = useFinanceService()
  const toast = useToast()
  const now = useNow()
  const { translate, timeZone } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const errors = useFormErrors()
  const isBusy = ref(false)

  /** Today in the person's zone: the same value in the server render and in the browser */
  function createEmptyEntry(): LedgerEntryValues {
    return { id: '', kind: 'expense', amount: null, category: '', note: '', occurredOn: formatIsoDate(now.value, timeZone.value) }
  }

  const values = reactive<LedgerEntryValues>(createEmptyEntry())

  function startEditingEntry(entry: FinanceEntry): void {
    Object.assign(values, { id: entry.id, kind: entry.kind, amount: entry.amount, category: entry.category ?? '', note: entry.note ?? '', occurredOn: entry.occurredOn })
  }

  function resetLedgerForm(): void {
    errors.clearErrors()
    Object.assign(values, createEmptyEntry())
  }

  async function saveLedgerEntry(): Promise<void> {
    errors.clearErrors()
    const parsed = financeEntryCreateSchema.safeParse({ kind: values.kind, amount: values.amount, category: values.category || null, note: values.note || null, occurredOn: values.occurredOn })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    isBusy.value = true
    try {
      if (values.id) await financeService.updateFinanceEntry(values.id, parsed.data)
      else await financeService.createFinanceEntry(parsed.data)
      resetLedgerForm()
      toast.showSuccess(translate('finance.saved'))
      await onChanged()
    }
    catch (error) {
      errors.showFailure(error)
    }
    finally {
      isBusy.value = false
    }
  }

  async function deleteLedgerEntry(entry: FinanceEntry): Promise<void> {
    const isConfirmed = await requestConfirmation({ title: translate('finance.deleteTitle'), message: translate('finance.deleteMsg'), confirmLabel: translate('common.delete'), isDanger: true })
    if (!isConfirmed) return
    try {
      await financeService.deleteFinanceEntry(entry.id)
      await onChanged()
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { values, errors, isBusy, startEditingEntry, resetLedgerForm, saveLedgerEntry, deleteLedgerEntry }
}
