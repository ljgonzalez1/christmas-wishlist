import type { KeyEntry, SetupDefaults } from '#shared/contracts/infrastructure'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getLanguage } from '#shared/i18n/locale-profiles'
import { isApiError } from '~/services/api/api-error'
import { createSetupService } from '~/services/setup/setup-service'
import { readFailureMessage } from '~/utils/failure-message'
import { findSetupStepOfField, type SetupStep } from '~/utils/setup-steps'
import { useApiClient } from './api-client'
import { useI18n } from './i18n'
import { useConnectionTest } from './infrastructure-section'
import { useLocaleState, useTimeZone } from './locale-state'
import { createEmptySetupValues, detectLocaleSettings, type EditableKey, type SetupValues } from './setup-values'

/**
 * The setup's state and calls. The code unlocks everything; the defaults come from the server (Docker's services,
 * generated keys); keys, database and mail are saved by their own steps, everything else by the last one.
 */
export interface StepOutcome {
  isDone: boolean
  message: string
  /** A step the server sent back to (last step only) */
  step: SetupStep | null
}

const EDITABLE_KEYS: readonly EditableKey[] = ['JWT_SECRET', 'PASSWORD_PEPPER', 'SETTINGS_KEY']

export function useSetupWizard() {
  const code = ref('')
  const setupService = createSetupService(useApiClient((): Record<string, string> => (code.value ? { 'x-setup-code': code.value } : {})))
  const { translate } = useI18n()
  const values = reactive<SetupValues>(createEmptySetupValues())
  // First guess, the same on the server and in the browser (no hydration differences): the page's language and zone
  const uiLocale = useLocaleState()
  const uiTimeZone = useTimeZone()
  values.locale = { structureLocale: uiLocale.value, defaultLocale: uiLocale.value, defaultLanguage: getLanguage(uiLocale.value), timeZone: uiTimeZone.value }
  /** What the device itself says (languages and time zone), known once the page runs in the browser */
  const detectedLocale = ref<LocaleCode>(uiLocale.value)
  /** The code is checked and the defaults loaded once: going back to it later keeps what was edited since */
  const isCodeAccepted = ref(false)
  const keyEntries = ref<KeyEntry[]>([])
  const requestOrigin = ref('')
  const databaseTest = useConnectionTest(() => setupService.testDatabase(values.database))
  const storageTest = useConnectionTest(() => setupService.testStorage(values.storage, values.buckets))
  const isBusy = ref(false)

  function applyDefaults(loaded: SetupDefaults, keys: KeyEntry[]): void {
    requestOrigin.value = loaded.requestOrigin
    const { database, storage, buckets, network, access } = loaded.defaults
    Object.assign(values, { database, storage, buckets, network, access })
    keyEntries.value = keys
    for (const name of EDITABLE_KEYS) values.keys[name] = keys.find(entry => entry.name === name)?.value ?? ''
  }

  async function runStep(action: () => Promise<string>): Promise<StepOutcome> {
    isBusy.value = true
    try {
      return { isDone: true, message: await action(), step: null }
    }
    catch (error) {
      const field = isApiError(error) ? Object.keys(error.fieldErrors)[0] : undefined
      return { isDone: false, message: readFailureMessage(error, translate('common.unknownError')), step: field ? findSetupStepOfField(field) : null }
    }
    finally {
      isBusy.value = false
    }
  }

  const acceptCode = (): Promise<StepOutcome> => runStep(async () => {
    await setupService.checkCode(code.value)
    if (isCodeAccepted.value) return ''
    const [loaded, keys] = await Promise.all([setupService.readDefaults(), setupService.listKeys()])
    applyDefaults(loaded, keys)
    isCodeAccepted.value = true
    return ''
  })

  // Refined with the device before anyone touches the first screen (the time zone is only known here)
  onMounted(() => {
    const detected = detectLocaleSettings()
    detectedLocale.value = detected.structureLocale
    if (values.locale.structureLocale === uiLocale.value) values.locale = detected
    else values.locale.timeZone = detected.timeZone
  })

  const saveKeys = (): Promise<StepOutcome> => runStep(async () => {
    keyEntries.value = await setupService.saveKeys({ ...values.keys })
    return translate('setup.keysSaved')
  })

  const saveDatabase = (): Promise<StepOutcome> => runStep(async () => {
    const newPassword = values.changeDatabasePassword ? values.newDatabasePassword : undefined
    const check = await setupService.saveDatabase(values.database, newPassword)
    databaseTest.check.value = check
    if (newPassword) Object.assign(values, { database: { ...values.database, password: newPassword }, changeDatabasePassword: false, newDatabasePassword: '' })
    return translate('setup.working', { detail: check.detail })
  })

  const saveMail = (): Promise<StepOutcome> => runStep(async () => (await setupService.saveMail({ ...values.mail })).message)
  const sendMailTest = (to: string): Promise<StepOutcome> => runStep(async () => (await setupService.sendMailTest(to)).message)

  const finish = (): Promise<StepOutcome> => runStep(async () => {
    const { passwordConfirm, ...administrator } = values.admin
    const completed = await setupService.finish({
      locale: values.locale, administrator: { ...administrator, passwordConfirm }, network: values.network, storage: values.storage, buckets: values.buckets,
      access: values.access,
    })
    return completed.redirect
  })

  return {
    code, values, keyEntries, requestOrigin, databaseTest, storageTest, isBusy, detectedLocale, isCodeAccepted,
    acceptCode, saveKeys, saveDatabase, saveMail, sendMailTest, finish,
  }
}

export type SetupWizard = ReturnType<typeof useSetupWizard>
