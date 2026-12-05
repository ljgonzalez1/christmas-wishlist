import type { ConnectionCheck, InfrastructureView } from '#shared/contracts/infrastructure'
import type { z } from '#shared/validation/primitives'
import { readFailureMessage } from '~/utils/failure-message'
import { useSchemaForm } from './schema-form'
import { useI18n } from './i18n'
import { useToast } from './toast'

export interface SectionOptions {
  /** The admin's password is asked again (data, photos, addresses) and sent as currentPassword */
  isConfirmed: boolean
}

/**
 * One part of the infrastructure page: checked here with the shared schema, saved on its own, and the page gets the
 * new view back. A refused save leaves the typed values in place; the confirmation password is never kept.
 */
export function useInfrastructureSection<TSchema extends z.ZodType>(
  schema: TSchema,
  readValues: () => Record<string, unknown>,
  send: (values: z.output<TSchema>) => Promise<InfrastructureView>,
  applyView: (view: InfrastructureView) => void,
  options: SectionOptions = { isConfirmed: false },
) {
  const { errors, isSaving, submitValidated } = useSchemaForm()
  const { translate } = useI18n()
  const toast = useToast()
  const currentPassword = ref('')
  /** Values travel as { connection } or { network }: their fields are shown without that prefix */
  const fieldErrors = computed(() => Object.fromEntries(
    Object.entries(errors.fieldErrors.value).map(([field, message]) => [field.replace(/^(?:connection|network)\./, ''), message]),
  ))

  async function saveSection(): Promise<void> {
    const confirmation = options.isConfirmed ? { currentPassword: currentPassword.value } : {}
    await submitValidated(schema, { ...readValues(), ...confirmation }, async (request) => {
      applyView(await send(request))
      currentPassword.value = ''
      toast.showSuccess(translate('admin.infrastructure.saved'))
    })
  }

  return { fieldErrors, formError: errors.formError, isSaving, currentPassword, saveSection }
}

/** A "test the connection" button: the last answer, or the failure as a problem. */
export function useConnectionTest(runCheck: () => Promise<ConnectionCheck>) {
  const { translate } = useI18n()
  const check = ref<ConnectionCheck | null>(null)
  const isTesting = ref(false)

  async function testConnection(): Promise<void> {
    isTesting.value = true
    try {
      check.value = await runCheck()
    }
    catch (error) {
      check.value = { isWorking: false, detail: '', problem: readFailureMessage(error, translate('common.unknownError')) }
    }
    finally {
      isTesting.value = false
    }
  }

  return { check, isTesting, testConnection }
}
