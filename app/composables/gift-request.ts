import type { GiftField } from '#shared/domain/gift-fields'
import { collectStepErrors, listStepRecommendations } from '~/utils/gift-request/checks'
import { createRequestDraft, findEntry, findGroup, readModeKind, type RequestDraft, type RequestMode } from '~/utils/gift-request/draft'
import { findStepProblem } from '~/utils/gift-request/step-problems'
import { findFirstStep, isSameStep, listEntrySteps, predictRoute, type StepRef } from '~/utils/gift-request/route'
import { switchGiftKind } from '~/utils/gift-form-values'
import type { PhotoSlot } from '~/utils/gift-photo-plan'
import { useSiteSettings } from './site-settings'

/**
 * 16.14.0: the state of the step-by-step request: what it describes (the draft), the screens walked (going back
 * returns to the screen really visited before, keeping what was typed), the route foreseen from there and what keeps
 * the current screen from going on. The person may try "Next" anyway: the problems of that screen are then shown, and
 * recommended fields left empty are pointed out once before going on.
 */
export function useGiftRequestState() {
  const settings = useSiteSettings()
  const draft = reactive<RequestDraft>(createRequestDraft(settings.value))
  const history = ref<StepRef[]>([{ id: 'kind' }])
  /** Opened from a group or a pack: its first screens are not asked */
  const isPreset = ref(false)
  const areErrorsShown = ref(false)
  /** Recommended fields of this screen, pointed out once (a second "Next" goes on) */
  const reminder = ref<GiftField[]>([])
  const remindedSteps = new Set<string>()

  const current = computed<StepRef>(() => history.value.at(-1) ?? { id: 'kind' })
  const currentEntry = computed(() => findEntry(draft, current.value.entryKey))
  const currentGroup = computed(() => findGroup(draft, current.value.groupKey))
  const foreseen = computed(() => predictRoute(draft, settings.value, current.value, isPreset.value))
  const route = computed(() => [...history.value, ...foreseen.value])
  const stepErrors = computed(() => collectStepErrors(draft, current.value.id, currentEntry.value, settings.value))
  const stepProblem = computed(() => findStepProblem(draft, current.value, settings.value))
  const canContinue = computed(() => !Object.keys(stepErrors.value).length && !stepProblem.value)
  /** The last screen of the gift being described (its "Listo" or "add another" comes here) */
  const isLastEntryStep = computed(() => {
    const entry = currentEntry.value
    return !!entry && isSameStep(listEntrySteps(draft, settings.value, entry).at(-1), current.value)
  })

  function reset(photos: PhotoSlot[] = []): void {
    Object.assign(draft, createRequestDraft(settings.value, photos))
    history.value = [{ id: 'kind' }]
    isPreset.value = false
    clearScreenState()
    remindedSteps.clear()
  }

  function clearScreenState(): void {
    areErrorsShown.value = false
    reminder.value = []
  }

  function goTo(step: StepRef): void {
    history.value = [...history.value, step]
    clearScreenState()
  }

  /** Starts on a screen of its own (opened from a group or a pack): nothing before it. */
  function startAt(step: StepRef): void {
    history.value = [step]
    clearScreenState()
  }

  /** Back to the screen really visited before; one that no longer exists (its gift removed) is passed over. */
  function goBack(): void {
    const next = history.value.slice(0, -1)
    while (next.length > 1 && !isStepAlive(next.at(-1)!)) next.pop()
    if (next.length) history.value = next
    clearScreenState()
  }

  function isStepAlive(step: StepRef): boolean {
    if (step.entryKey && !findEntry(draft, step.entryKey)) return false
    return !step.groupKey || !!findGroup(draft, step.groupKey)
  }

  /** Whether "Next" may go on now; otherwise the problems (or, once, the recommended fields) are shown. */
  function tryContinue(): boolean {
    if (!canContinue.value) {
      areErrorsShown.value = true
      return false
    }
    const stepKey = `${current.value.id}:${current.value.entryKey ?? ''}`
    const missing = listStepRecommendations(current.value.id, currentEntry.value, settings.value)
    if (missing.length && !remindedSteps.has(stepKey)) {
      remindedSteps.add(stepKey)
      reminder.value = missing
      return false
    }
    return true
  }

  /** "Next": the first screen foreseen. */
  function goNext(): void {
    if (!tryContinue()) return
    const next = foreseen.value[0]
    if (next) goTo(next)
  }

  /** A new mode keeps what was typed in common (the kind changes the first gift; a list keeps only it). */
  function chooseMode(mode: RequestMode): void {
    const kind = readModeKind(mode)
    const first = draft.entries[0]
    if (first && first.values.kind !== kind) {
      first.values = switchGiftKind(first.values, kind, settings.value)
      draft.entries = [first]
    }
    draft.mode = mode
  }

  return {
    draft, history, isPreset, current, currentEntry, currentGroup, foreseen, route, stepErrors, stepProblem, canContinue, isLastEntryStep,
    areErrorsShown, reminder, reset, goTo, startAt, goBack, goNext, tryContinue, chooseMode, findFirstStep: () => findFirstStep(draft, settings.value, isPreset.value),
  }
}

export type GiftRequestState = ReturnType<typeof useGiftRequestState>
