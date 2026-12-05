import { readFailureMessage } from '~/utils/failure-message'
import { isApiError } from '~/services/api/api-error'
import { useI18n } from './i18n'

export type SplitAction = 'accept' | 'reject'
export type InvitationOutcome = 'accepted' | 'rejected'

/** State of answering one split invitation (shared by the in-app list and the e-mailed link page). */
export function useInvitationAnswer() {
  const { translate } = useI18n()
  const isBusy = ref(false)
  const errorMessage = ref('')
  const outcome = ref<InvitationOutcome | null>(null)

  /** Runs the request that answers; on success the outcome is recorded, on failure the reason is shown. */
  async function runAnswer(action: SplitAction, sendAnswer: () => Promise<unknown>): Promise<void> {
    isBusy.value = true
    errorMessage.value = ''
    try {
      await sendAnswer()
      outcome.value = action === 'accept' ? 'accepted' : 'rejected'
    }
    catch (error) {
      const shareError = isApiError(error) ? error.fieldErrors.shareBasisPoints : undefined
      errorMessage.value = shareError ?? readFailureMessage(error, translate('common.unknownError'))
    }
    finally {
      isBusy.value = false
    }
  }

  return { isBusy, errorMessage, outcome, runAnswer }
}
