import type { SignUpSubmission } from './sign-up-draft'
import type { ProfileStep, SubmissionState } from '~/utils/sign-up-steps'

/**
 * The account request leaving in the background (from the install screen): its state, its message and, when the
 * server refused a field, the step to go back to. Sending again is always possible.
 */
export function useSignUpSubmission(submitRegistration: () => Promise<SignUpSubmission>, goToStep: (step: ProfileStep) => void) {
  const submission = reactive({ state: 'sending' as SubmissionState, message: '', failedStep: null as ProfileStep | null })

  async function submitInBackground(): Promise<void> {
    submission.state = 'sending'
    const outcome = await submitRegistration()
    submission.message = outcome.message
    submission.failedStep = outcome.isSent ? null : outcome.step
    submission.state = outcome.isSent ? 'sent' : 'failed'
  }

  function returnToFailedStep(): void {
    if (submission.failedStep) goToStep(submission.failedStep)
  }

  return { submission, submitInBackground, returnToFailedStep }
}
