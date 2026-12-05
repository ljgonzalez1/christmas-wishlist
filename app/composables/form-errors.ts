import type { z } from 'zod'
import type { MessageKey } from '#shared/i18n/message-types'
import { collectFieldErrors } from '#shared/validation/field-errors'
import { isApiError } from '~/services/api/api-error'
import { useI18n } from './i18n'

/**
 * The errors of one form: a message per field and a summary. Shared validation (zod) produces deferred messages,
 * translated here; the API's are already translated.
 */
export function useFormErrors() {
  const { translate, translateMessage } = useI18n()
  const fieldErrors = ref<Record<string, string>>({})
  const formError = ref('')

  function clearErrors(): void {
    fieldErrors.value = {}
    formError.value = ''
  }

  function showValidationErrors(error: z.ZodError, summaryKey: MessageKey = 'errors.checkForm'): void {
    const collected = collectFieldErrors(error)
    fieldErrors.value = Object.fromEntries(Object.entries(collected).map(([field, message]) => [field, translateMessage(message)]))
    formError.value = translate(summaryKey)
  }

  function showFieldError(field: string, message: string): void {
    fieldErrors.value = { ...fieldErrors.value, [field]: message }
  }

  /** A rejected request: the server's per-field messages and its summary. */
  function showFailure(error: unknown): void {
    fieldErrors.value = isApiError(error) ? { ...error.fieldErrors } : {}
    formError.value = isApiError(error) ? error.message : translate('common.unknownError')
  }

  const hasErrors = computed(() => !!formError.value || Object.keys(fieldErrors.value).length > 0)

  return { fieldErrors, formError, hasErrors, clearErrors, showValidationErrors, showFieldError, showFailure }
}
