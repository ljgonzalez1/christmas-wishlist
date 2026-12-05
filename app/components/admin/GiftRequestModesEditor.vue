<script setup lang="ts">
import { REQUEST_QUESTION_MODES, REQUEST_QUESTIONS, type GiftRequestModes } from '#shared/domain/gift-request-modes'
import { useI18n } from '~/composables/i18n'

/**
 * 16.14.0: the questions of the step-by-step request ("Pedir un regalo") that are not a field of one kind: the second
 * shop, the price with discount, "Sorpréndeme", the names in a pack, "¿Es indispensable?", repeating an option and
 * the cards of one gift card in a pack. A choice is only shown or hidden (its default answer is used); a name may also
 * be recommended or required. A step whose fields and questions are all hidden is skipped (and has no dot).
 */
const props = defineProps<{ modes: GiftRequestModes }>()
const { translate } = useI18n()
const form = toRef(props, 'modes')
</script>

<template>
  <fieldset class="glass-soft mt-3 px-3 py-1 sm:px-4">
    <legend class="px-1 text-sm font-bold">
      {{ translate('admin.settings.requestSteps.title') }}
    </legend>
    <p class="hint pt-1">
      {{ translate('admin.settings.requestSteps.lead') }}
    </p>
    <div class="grid divide-y divide-line/60">
      <FieldModePicker
        v-for="question in REQUEST_QUESTIONS"
        :key="question"
        v-model="form[question]"
        :label="translate(`admin.settings.requestSteps.question.${question}`)"
        :hint="translate(`admin.settings.requestSteps.hint.${question}`)"
        :modes="REQUEST_QUESTION_MODES[question]"
      />
    </div>
  </fieldset>
</template>
