<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** The initial budget of the finances (16.6): optional unless the admin requires it; it can change later. */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const errors = computed(() => props.draft.listVisibleErrors('budget'))
const identity = props.draft.identity
const fieldId = useId()
const isRequired = computed(() => settings.value.accountRequiredFields.initialBudget)
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.budget.title')"
    :lead="translate('auth.flow.budget.lead')"
    :can-continue="draft.isStepValid('budget')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('budget')"
  >
    <div>
      <label
        :for="fieldId"
        class="label"
      >{{ translate('finance.startingBalance') }}<RequiredMark :is-required="isRequired" /></label>
      <MoneyInput
        :id="fieldId"
        v-model="identity.budget"
        :required="isRequired"
        :invalid="!!errors.budget"
        :describedby="errors.budget ? `${fieldId}-error` : undefined"
      />
      <FieldError
        :id="`${fieldId}-error`"
        :message="errors.budget"
      />
    </div>
  </FlowStepFrame>
</template>
