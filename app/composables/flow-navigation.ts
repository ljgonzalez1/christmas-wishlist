import type { Ref } from 'vue'

export type SlideDirection = 'forward' | 'backward'

/**
 * Which screen of a guided flow is shown and which way the next one slides in (each screen focuses its own heading
 * when it arrives, so screen readers announce it and keyboard users continue from the top).
 */
export function useFlowNavigation<TStep extends string>(steps: Ref<readonly TStep[]>, initialStep: TStep) {
  const step = ref(initialStep) as Ref<TStep>
  const direction = ref<SlideDirection>('forward')
  const stepIndex = computed(() => Math.max(0, steps.value.indexOf(step.value)))

  function goToStep(target: TStep): void {
    direction.value = steps.value.indexOf(target) < stepIndex.value ? 'backward' : 'forward'
    step.value = target
  }

  function goToNextStep(): void {
    const next = steps.value[stepIndex.value + 1]
    if (next) goToStep(next)
  }

  function goToPreviousStep(): void {
    const previous = steps.value[stepIndex.value - 1]
    if (previous) goToStep(previous)
  }

  return { step, direction, stepIndex, goToStep, goToNextStep, goToPreviousStep }
}
