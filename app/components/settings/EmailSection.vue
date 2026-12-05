<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useEmailChangeForm } from '~/composables/email-change-form'
import { useI18n } from '~/composables/i18n'

const props = defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { newEmail, password, resultMessage, errors, isBusy, submitEmailChange } = useEmailChangeForm(props.account)
const { fieldErrors, formError } = errors
const fieldIds = { email: useId(), password: useId() }
/** The schema of an addition names the field "email"; of a change, "newEmail" */
const emailError = computed(() => fieldErrors.value.newEmail || fieldErrors.value.email)
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('settings.emailTitle') }}
    </h2>
    <p class="text-muted">
      {{ account.email ? translate('settings.emailCurrent', { email: account.email }) : translate('settings.emailNone') }}
    </p>
    <p class="text-sm text-muted">
      {{ translate('settings.signsOutEverywhere') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="submitEmailChange"
    >
      <div>
        <label
          :for="fieldIds.email"
          class="label"
        >{{ account.email ? translate('settings.newEmail') : translate('settings.addEmail') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.email"
          v-model="newEmail"
          class="input"
          type="email"
          autocomplete="email"
          autocapitalize="off"
          :aria-invalid="!!emailError"
          :aria-describedby="emailError ? `${fieldIds.email}-error` : undefined"
        >
        <FieldError
          :id="`${fieldIds.email}-error`"
          :message="emailError"
        />
      </div>
      <PasswordField
        :id="fieldIds.password"
        v-model="password"
        :label="translate('settings.currentPassword')"
        :error="fieldErrors.password"
      />
      <p
        v-if="resultMessage"
        class="glass-soft border-ok/40 bg-ok/10 p-3 text-sm font-semibold sm:col-span-2"
        role="status"
      >
        {{ resultMessage }}
      </p>
      <p
        v-if="formError"
        class="field-error sm:col-span-2"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="sm:col-span-2">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isBusy"
        >
          {{ account.email ? translate('settings.sendConfirm') : translate('settings.saveEmail') }}
        </button>
      </div>
    </form>
  </section>
</template>
