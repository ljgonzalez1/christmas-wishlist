<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** The phone, required unless the admin made it optional. */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const errors = computed(() => props.draft.listVisibleErrors('phone'))
const details = props.draft.details
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.phone.title')"
    :lead="translate('auth.flow.phone.lead')"
    :can-continue="draft.isStepValid('phone')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('phone')"
  >
    <PhoneField
      v-model="details.phone"
      :error="errors.phone"
      :is-required="settings.accountRequiredFields.phone"
    />
  </FlowStepFrame>
</template>
