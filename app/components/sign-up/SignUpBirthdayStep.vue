<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** Day and month of the birthday, optional unless the admin requires it. */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const errors = computed(() => props.draft.listVisibleErrors('birthday'))
const details = props.draft.details
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.birthday.title')"
    :lead="translate('auth.flow.birthday.lead')"
    :can-continue="draft.isStepValid('birthday')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('birthday')"
  >
    <BirthdayFields
      v-model:day="details.birthdayDay"
      v-model:month="details.birthdayMonth"
      :errors="errors"
      :is-required="settings.accountRequiredFields.birthday"
    />
  </FlowStepFrame>
</template>
