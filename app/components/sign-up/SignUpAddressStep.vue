<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** Where gifts can be sent (optional unless the admin requires it) and whether the members may see it. */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const details = props.draft.details
const errors = computed(() => props.draft.listVisibleErrors('address'))
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.address.title')"
    :lead="translate('auth.flow.address.lead')"
    :can-continue="draft.isStepValid('address')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('address')"
  >
    <p
      v-if="settings.accountRequiredFields.address"
      class="hint"
    >
      <RequiredMark :is-required="true" /> {{ translate('validation.required') }}
    </p>
    <ShippingFields
      v-model:address="details.address"
      v-model:is-shared="details.addressShared"
      :errors="errors"
      :is-required="settings.accountRequiredFields.address"
    />
    <FieldError :message="errors.address" />
  </FlowStepFrame>
</template>
