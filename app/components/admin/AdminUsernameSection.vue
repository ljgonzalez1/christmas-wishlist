<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useAdminUsernameForm } from '~/composables/admin-own-account'
import { useI18n } from '~/composables/i18n'

/** The admin's login name, chosen at setup and changeable here with the current password. */
const props = defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { newUsername, currentPassword, errors, saveAdminUsername } = useAdminUsernameForm(props.account)
const { fieldErrors, formError } = errors
const fieldIds = { username: useId(), password: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('admin.profile.usernameTitle') }}
    </h2>
    <p class="break-words text-muted">
      {{ account.username }} — {{ translate('admin.profile.usernameLead') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:grid-cols-2 sm:gap-4"
      novalidate
      @submit.prevent="saveAdminUsername"
    >
      <div>
        <label
          :for="fieldIds.username"
          class="label"
        >{{ translate('admin.profile.newUsername') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="fieldIds.username"
          v-model="newUsername"
          class="input"
          autocomplete="username"
          autocapitalize="off"
          spellcheck="false"
          maxlength="32"
          :aria-invalid="!!fieldErrors.newUsername"
          :aria-describedby="fieldErrors.newUsername ? `${fieldIds.username}-error` : undefined"
        >
        <FieldError
          :id="`${fieldIds.username}-error`"
          :message="fieldErrors.newUsername"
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
          {{ translate('admin.profile.changeUsername') }}
        </button>
      </div>
    </form>
  </section>
</template>
