<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useI18n } from '~/composables/i18n'
import { usePasswordChangeForm } from '~/composables/password-change-form'

const props = defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { currentPassword, newPassword, resultMessage, errors, isBusy, submitPasswordChange } = usePasswordChangeForm(props.account)
const { password, passwordConfirm, decision } = newPassword
const { fieldErrors, formError } = errors
const currentFieldId = useId()
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('settings.passwordTitle') }}
    </h2>
    <p class="text-muted">
      {{ account.email ? translate('settings.passwordLead') : translate('settings.passwordLeadNoEmail') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:gap-4"
      novalidate
      @submit.prevent="submitPasswordChange"
    >
      <PasswordField
        :id="currentFieldId"
        v-model="currentPassword"
        :label="translate('settings.currentPassword')"
        :error="fieldErrors.currentPassword"
      />
      <NewPasswordFields
        v-model="password"
        v-model:confirmation="passwordConfirm"
        v-model:decision="decision"
        :username="account.username"
        :name="account.name"
        :email="account.email"
        :errors="fieldErrors"
      />
      <p
        v-if="resultMessage"
        class="glass-soft border-ok/40 bg-ok/10 p-3 text-sm font-semibold"
        role="status"
      >
        {{ resultMessage }}
      </p>
      <p
        v-if="formError"
        class="field-error"
        role="alert"
      >
        {{ formError }}
      </p>
      <div>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isBusy"
        >
          {{ translate('settings.changePassword') }}
        </button>
      </div>
    </form>
  </section>
</template>
