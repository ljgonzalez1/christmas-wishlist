<script setup lang="ts">
import { MAX_SESSION_DAYS, MIN_SESSION_DAYS } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/** How long "keep me signed in" lasts, in days. */
const days = defineModel<number>({ required: true })
const { translate } = useI18n()
const fieldId = useId()
const label = computed(() => translate('setup.sessionDays', { days: days.value, count: days.value }))
</script>

<template>
  <div>
    <label
      :for="fieldId"
      class="label"
    >{{ label }}<RequiredMark :is-required="true" /></label>
    <input
      :id="fieldId"
      v-model.number="days"
      type="range"
      class="w-full accent-berry-600"
      :min="MIN_SESSION_DAYS"
      :max="MAX_SESSION_DAYS"
      step="1"
      :aria-valuetext="label"
      :aria-describedby="`${fieldId}-hint`"
    >
    <p
      :id="`${fieldId}-hint`"
      class="hint"
    >
      {{ translate('admin.settings.sessionDaysHint') }}
    </p>
  </div>
</template>
