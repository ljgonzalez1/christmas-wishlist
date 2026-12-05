<script setup lang="ts">
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/** Given and family names (trimmed and checked as person names) and the optional nickname. */
const props = defineProps<{ draft: SignUpDraft, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const errors = computed(() => props.draft.listVisibleErrors('names'))
const identity = props.draft.identity
const fieldIds = { nickname: useId(), nicknameError: useId() }
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.names.title')"
    :lead="translate('auth.flow.names.lead')"
    :can-continue="draft.isStepValid('names')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('names')"
  >
    <NameFields
      v-model:given-names="identity.givenNames"
      v-model:family-names="identity.familyNames"
      :errors="errors"
    />
    <div>
      <label
        :for="fieldIds.nickname"
        class="label"
      >{{ translate('auth.nickname') }}<RequiredMark :is-required="settings.accountRequiredFields.nickname" /></label>
      <input
        :id="fieldIds.nickname"
        v-model="identity.nickname"
        class="input"
        autocomplete="nickname"
        maxlength="40"
        :aria-required="settings.accountRequiredFields.nickname"
        :aria-invalid="!!errors.nickname"
        :aria-describedby="errors.nickname ? fieldIds.nicknameError : undefined"
      >
      <FieldError
        :id="fieldIds.nicknameError"
        :message="errors.nickname"
      />
    </div>
  </FlowStepFrame>
</template>
