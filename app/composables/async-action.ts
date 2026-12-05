import { readFailureMessage } from '~/utils/failure-message'
import { useI18n } from './i18n'

/** Busy flag and error message around one user action (the action itself keeps its result). */
export function useAsyncAction() {
  const { translate } = useI18n()
  const isBusy = ref(false)
  const errorMessage = ref('')

  /** Runs the action once at a time; a failure becomes the message to show. */
  async function runAction(action: () => Promise<void>): Promise<void> {
    if (isBusy.value) return
    isBusy.value = true
    errorMessage.value = ''
    try {
      await action()
    }
    catch (error) {
      errorMessage.value = readFailureMessage(error, translate('common.unknownError'))
    }
    finally {
      isBusy.value = false
    }
  }

  return { isBusy, errorMessage, runAction }
}
