<script setup lang="ts">
import type { GiftRequestActions } from '~/composables/gift-request-actions'
import type { GiftRequestState } from '~/composables/gift-request'
import type { DraftEntry } from '~/utils/gift-request/draft'

/**
 * 16.14.0: the fields of the current screen of the request (each screen is its own component; the frame, the dots and
 * the buttons are GiftRequestModal's). 16.14.1: a request of several gifts uses the bigger screens (itemMore, cardWhole). Problems are shown once the person tried to go on.
 */
const props = defineProps<{
  state: GiftRequestState
  actions: GiftRequestActions
  errors: Record<string, string>
  problem: string | null
  place: string | null
  initialFile: File | null
  describeEntry: (entry: DraftEntry) => string
}>()
const step = computed(() => props.state.current.value.id)
const entry = computed(() => props.state.currentEntry.value)
const group = computed(() => props.state.currentGroup.value)
</script>

<template>
  <RequestKindStep
    v-if="step === 'kind'"
    :state="state"
  />
  <RequestOptionsGroupStep
    v-else-if="step === 'optionsGroup'"
    :state="state"
    :error="problem"
  />
  <RequestSetPlaceStep
    v-else-if="step === 'setPlace'"
    :state="state"
  />
  <RequestPackStep
    v-else-if="step === 'pack'"
    :state="state"
    :actions="actions"
    :problem="problem"
    :describe-entry="describeEntry"
  />
  <RequestGroupStep
    v-else-if="step === 'group' && group"
    :key="group.key"
    :group="group"
    :actions="actions"
    :problem="problem"
    :describe-entry="describeEntry"
  />
  <template v-else-if="entry">
    <RequestItemInfoStep
      v-if="step === 'itemInfo'"
      :key="entry.key"
      :state="state"
      :entry="entry"
      :errors="errors"
      :initial-file="initialFile"
    />
    <RequestItemStoreStep
      v-else-if="step === 'itemStore'"
      :key="`${entry.key}-store`"
      :entry="entry"
      :errors="errors"
      :place="place"
    />
    <RequestItemMoreStep
      v-else-if="step === 'itemMore'"
      :key="`${entry.key}-more`"
      :entry="entry"
      :errors="errors"
      :place="place"
    />
    <RequestItemDetailsStep
      v-else-if="step === 'itemDetails'"
      :key="`${entry.key}-details`"
      :entry="entry"
      :errors="errors"
      :place="place"
    />
    <RequestMoneyStep
      v-else-if="step === 'moneyAmount'"
      :key="`${entry.key}-money`"
      :state="state"
      :entry="entry"
      :errors="errors"
    />
    <RequestCardInfoStep
      v-else-if="step === 'cardInfo'"
      :key="`${entry.key}-card`"
      :state="state"
      :entry="entry"
      :errors="errors"
    />
    <RequestCardWholeStep
      v-else-if="step === 'cardWhole'"
      :key="`${entry.key}-whole`"
      :state="state"
      :entry="entry"
      :errors="errors"
    />
    <RequestCardAmountStep
      v-else-if="step === 'cardAmount'"
      :key="`${entry.key}-amount`"
      :entry="entry"
      :errors="errors"
      :place="place"
    />
  </template>
  <RequestFinishStep
    v-else-if="step === 'finish'"
    :state="state"
    :error="problem"
    :describe-entry="describeEntry"
  />
</template>
