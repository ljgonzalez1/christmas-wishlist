import { listSetupProblems } from '~/utils/setup-validation'
import { listSetupSteps, type SetupStep } from '~/utils/setup-steps'
import { useFlowNavigation } from './flow-navigation'
import { useI18n } from './i18n'
import { useSetupWizard, type StepOutcome } from './setup-wizard'
import { useToast } from './toast'

/**
 * The setup screen by screen: what blocks the current one (shown once "continue" was tried), the call some screens
 * make before moving on (code, keys, database, mail, install) and where a refusal of the last one is fixed.
 */
export function useSetupFlow() {
  const wizard = useSetupWizard()
  const { translateMessage } = useI18n()
  const toast = useToast()
  const steps = computed(() => listSetupSteps(wizard.values.mail.transport === 'disabled'))
  const navigation = useFlowNavigation<SetupStep>(steps, 'locale')
  const isRevealed = ref(false)
  const failure = reactive({ message: '', step: null as SetupStep | null })
  const buildSegments = useRuntimeConfig().public.buildSegments
  const problems = computed(() => listSetupProblems(navigation.step.value, wizard.values, buildSegments))
  const visibleErrors = computed(() => (isRevealed.value
    ? Object.fromEntries(Object.entries(problems.value).map(([field, message]) => [field, translateMessage(message)]))
    : {}))
  const canContinue = computed(() => Object.keys(problems.value).length === 0)
  const STEP_ACTIONS: Partial<Record<SetupStep, () => Promise<StepOutcome>>> = {
    code: wizard.acceptCode, keys: wizard.saveKeys, database: wizard.saveDatabase, mail: wizard.saveMail, review: wizard.finish,
  }

  watch(navigation.step, () => {
    isRevealed.value = false
    Object.assign(failure, { message: '', step: null })
  })

  function revealProblems(): void {
    isRevealed.value = true
  }

  async function advanceFromStep(): Promise<void> {
    const current = navigation.step.value
    const action = STEP_ACTIONS[current]
    const outcome = action ? await action() : { isDone: true, message: '', step: null }
    if (!outcome.isDone) return void Object.assign(failure, { message: outcome.message, step: outcome.step })
    if (current === 'review') return window.location.assign(outcome.message)
    if (outcome.message) toast.showSuccess(outcome.message)
    navigation.goToNextStep()
  }

  function goToFailedStep(): void {
    if (failure.step) navigation.goToStep(failure.step)
  }

  return { wizard, steps, ...navigation, visibleErrors, canContinue, failure, revealProblems, advanceFromStep, goToFailedStep }
}
