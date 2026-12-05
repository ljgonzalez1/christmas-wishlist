<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useAdminEmailForm } from '~/composables/admin-own-account'
import { useI18n } from '~/composables/i18n'

defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { newEmail, currentPassword, isRemoving, errors, saveAdminEmail } = useAdminEmailForm()
const { fieldErrors, formError } = errors
const fieldIds = { email: useId(), password: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('admin.profile.emailTitle') }}
    </h2>
    <p class="text-muted">
      {{ account.email || translate('admin.profile.noEmail') }} — {{ translate('admin.profile.emailLead') }}
    </p>
    <p class="text-sm text-muted">
      {{ translate('settings.signsOutEverywhere') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveAdminEmail"
    >
      <div>
        <label
          :for="fieldIds.email"
          class="label"
        >{{ translate('settings.newEmail') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.email"
          v-model="newEmail"
          class="input"
          type="email"
          autocomplete="email"
          autocapitalize="off"
          :disabled="isRemoving"
          :aria-invalid="!!fieldErrors.newEmail"
          :aria-describedby="fieldErrors.newEmail ? `${fieldIds.email}-error` : undefined"
        >
        <label
          v-if="account.email"
          class="mt-2 flex items-center gap-2 text-sm font-semibold"
        >
          <input
            v-model="isRemoving"
            type="checkbox"
            class="size-5 accent-berry-600"
          >
          {{ translate('admin.profile.removeEmail') }}
        </label>
        <FieldError
          :id="`${fieldIds.email}-error`"
          :message="fieldErrors.newEmail"
        />
      </div>
      <PasswordField
        :id="fieldIds.password"
        v-model="currentPassword"
        :label="translate('settings.currentPassword')"
        :error="fieldErrors.currentPassword"
      />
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
        >
          {{ translate('admin.profile.changeEmail') }}
        </button>
      </div>
    </form>
  </section>
</template>
