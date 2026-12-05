<script setup lang="ts">
import { useGiftRequestFlow } from '~/composables/gift-request-flow'
import { useI18n } from '~/composables/i18n'
import { findEntryGroup, listAllEntries } from '~/utils/gift-request/draft'

/**
 * 16.14.0: "Pedir un regalo" step by step (it replaces the long form for new gifts; editing keeps the form). On top,
 * where the request goes ("Regalo / Pack"), which step of how many, and the dots of the route walked and foreseen,
 * always joined by the line; then the screen with its title; below, Cancel, Back and the screen's main action. Hidden
 * screens are skipped and have no dot.
 */
/**
 * The screens' code is its own chunk (the layout stays light): fetched while the device is idle after the page loads,
 * so it is ready before the first "Pedir un regalo" (and kept offline by the service worker with the other chunks).
 */
const loadStepBody = () => import('./RequestStepBody.vue')
const RequestScreens = defineAsyncComponent(loadStepBody)
onMounted(() => {
  const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 2000))
  whenIdle(() => void loadStepBody().catch(() => undefined), { timeout: 8000 })
})

const flow = useGiftRequestFlow()
const { state, actions } = flow
const { translate, translateMessage } = useI18n()
const formId = useId()
const heading = ref<HTMLElement | null>(null)
const current = computed(() => state.current.value)
const labels = computed(() => state.route.value.map(step => translate(`giftRequest.step.${step.id}`)))
const currentIndex = computed(() => state.history.value.length - 1)
const errors = computed<Record<string, string>>(() => (state.areErrorsShown.value
  ? Object.fromEntries(Object.entries(state.stepErrors.value).map(([field, message]) => [field, translateMessage(message)]))
  : {}))
const problem = computed(() => (state.areErrorsShown.value && state.stepProblem.value ? translate(state.stepProblem.value) : null))
const draft = state.draft

/** Where the gift being described is: "Opción 2", "Giftcard 3", "Ítem 4 · Pinceles". */
const place = computed(() => {
  const entry = state.currentEntry.value
  if (!entry) return null
  const count = listAllEntries(draft).findIndex(candidate => candidate.key === entry.key) + 1
  if (draft.mode === 'options') return translate('giftRequest.entryOrdinal.option', { count })
  if (draft.mode === 'cards') return translate('giftRequest.entryOrdinal.card', { count })
  if (draft.mode !== 'pack') return null
  const group = findEntryGroup(draft, entry.key)
  const ordinal = translate('giftRequest.entryOrdinal.pack', { count })
  return group ? `${ordinal} · ${group.label.trim() || translate('giftRequest.unnamedGroup')}` : ordinal
})
const stepLine = computed(() => [translate('giftRequest.stepOf', { current: currentIndex.value + 1, total: labels.value.length }), place.value].filter(Boolean).join(' · '))

/** In a list, the last screen of its last gift: finish the list, or add another. */
const isListEnd = computed(() => (draft.mode === 'options' || draft.mode === 'cards') && state.isLastEntryStep.value
  && state.foreseen.value[0]?.id === 'finish')
const primary = computed<{ label: string, run: () => unknown }>(() => {
  if (state.reminder.value.length) return { label: translate('giftRequest.keepGoing'), run: state.goNext }
  if (current.value.id === 'finish') return { label: translate('giftRequest.submit'), run: flow.submit }
  if (current.value.id === 'pack') return { label: translate('giftRequest.finishPack'), run: state.goNext }
  if (current.value.id === 'group') return { label: translate('giftRequest.groupDone'), run: actions.finishGroup }
  if (draft.mode === 'pack' && state.isLastEntryStep.value) return { label: translate('giftRequest.entryDone'), run: actions.finishPackEntry }
  if (isListEnd.value) return { label: translate('giftRequest.finishList'), run: actions.finishList }
  return { label: translate('giftRequest.next'), run: state.goNext }
})
const secondaryLabel = computed(() => {
  if (!isListEnd.value) return null
  return translate(draft.mode === 'cards' ? 'giftRequest.addAnotherCard' : 'giftRequest.addOption')
})

function runPrimary(): void {
  if (state.reminder.value.length) {
    // The recommended fields were pointed out once: going on now is the person's choice
    state.reminder.value = []
  }
  void primary.value.run()
}

watch(() => [current.value.id, current.value.entryKey, current.value.groupKey], async () => {
  await nextTick()
  heading.value?.focus()
})
</script>

<template>
  <BaseModal
    :open="flow.isOpen.value"
    :title="translate('giftForm.titleCreate')"
    size="lg"
    @close="flow.leave"
  >
    <div class="grid gap-4">
      <div class="grid gap-1.5 border-b border-line-soft pb-3">
        <p class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
          <span class="text-muted">{{ translate(`giftRequest.modeTrail.${draft.mode}`) }}</span>
          <span
            class="font-bold"
            aria-live="polite"
          >{{ stepLine }}</span>
        </p>
        <RequestProgressDots
          :labels="labels"
          :current-index="currentIndex"
        />
        <p class="hint text-center text-xs">
          {{ translate('giftRequest.routeHint') }}
        </p>
      </div>
      <form
        :id="formId"
        method="post"
        class="grid gap-4 md:grid-cols-2"
        novalidate
        @submit.prevent="runPrimary"
      >
        <div class="md:col-span-2">
          <h3
            ref="heading"
            class="text-xl font-extrabold outline-none sm:text-2xl"
            tabindex="-1"
          >
            {{ translate(`giftRequest.step.${current.id}`) }}
          </h3>
          <p class="mt-1 text-sm text-muted">
            {{ translate(`giftRequest.lead.${current.id}`) }}
          </p>
        </div>
        <RequestScreens
          :state="state"
          :actions="actions"
          :errors="errors"
          :problem="problem"
          :place="place"
          :initial-file="state.currentEntry.value ? flow.consumePhoto(state.currentEntry.value) : null"
          :describe-entry="flow.submission.describeEntry"
        />
        <RequestReminder
          v-if="state.reminder.value.length"
          :fields="state.reminder.value"
        />
        <p
          v-if="flow.saveError.value"
          class="field-error md:col-span-2"
          role="alert"
        >
          {{ flow.saveError.value }}
        </p>
        <RequiredLegend class="col-span-full" />
      </form>
    </div>
    <template #footer>
      <RequestFooter
        :form-id="formId"
        :primary-label="primary.label"
        :secondary-label="secondaryLabel"
        :can-go-back="state.history.value.length > 1"
        :can-continue="state.canContinue.value"
        :is-busy="flow.isSaving.value"
        @cancel="flow.leave"
        @back="state.goBack"
        @secondary="actions.addListEntry"
      />
    </template>
  </BaseModal>
</template>
