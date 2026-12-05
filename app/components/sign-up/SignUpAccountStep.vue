<script setup lang="ts">
import { joinPersonNames } from '#shared/text/person-names'
import type { SignUpDraft } from '~/composables/sign-up-draft'
import { useI18n } from '~/composables/i18n'

/** Username (checked while typing; private) and the password twice (never trimmed: spaces may matter). */
const props = defineProps<{ draft: SignUpDraft, email: string, focusOnMount: boolean }>()
const emit = defineEmits<{ continue: [], back: [] }>()
const { translate } = useI18n()
const { identity, newPassword, usernameState } = props.draft
const { password, passwordConfirm, decision } = newPassword
const errors = computed(() => props.draft.listVisibleErrors('account'))
const fieldIds = { username: useId(), usernameInfo: useId() }
const displayName = computed(() => joinPersonNames(identity.givenNames, identity.familyNames))

function lowercaseUsername(): void {
  identity.username = identity.username.toLowerCase()
}
</script>

<template>
  <FlowStepFrame
    :title="translate('auth.flow.account.title')"
    :lead="translate('auth.flow.account.lead')"
    :can-continue="draft.isStepValid('account')"
    :focus-on-mount="focusOnMount"
    @continue="emit('continue')"
    @back="emit('back')"
    @blocked="draft.revealStepErrors('account')"
  >
    <div>
      <label
        :for="fieldIds.username"
        class="label"
      >{{ translate('auth.usernameLabel') }}<RequiredMark :is-required="true" /></label>
      <input
        :id="fieldIds.username"
        v-model="identity.username"
        class="input"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
        maxlength="32"
        required
        aria-required="true"
        :placeholder="translate('auth.usernamePh')"
        :aria-invalid="!!errors.username || usernameState === 'taken'"
        :aria-describedby="fieldIds.usernameInfo"
        @input="lowercaseUsername"
      >
      <div
        :id="fieldIds.usernameInfo"
        aria-live="polite"
      >
        <UsernameStatus :state="usernameState" />
        <p
          v-if="usernameState !== 'invalid'"
          class="hint"
        >
          {{ translate('auth.usernameHint') }}
        </p>
        <FieldError :message="errors.username" />
      </div>
    </div>
    <NewPasswordFields
      v-model="password"
      v-model:confirmation="passwordConfirm"
      v-model:decision="decision"
      :username="identity.username"
      :name="displayName"
      :email="email"
      :errors="errors"
    />
  </FlowStepFrame>
</template>
