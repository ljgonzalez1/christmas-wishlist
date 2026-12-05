<script setup lang="ts">
import type { OwnAccount } from '#shared/contracts/account'
import { useAdminPasswordForm } from '~/composables/admin-own-account'
import { useI18n } from '~/composables/i18n'

/** The admin may use any password; the members' rules it breaks are shown as warnings, never as errors. */
const props = defineProps<{ account: OwnAccount }>()
const { translate } = useI18n()
const { currentPassword, password, passwordConfirm, ruleWarnings, errors, saveAdminPassword } = useAdminPasswordForm(props.account)
const { fieldErrors, formError } = errors
const fieldIds = { current: useId(), password: useId(), confirmation: useId() }
</script>

<template>
  <section class="card grid gap-3 sm:gap-4">
    <h2 class="section-title">
      {{ translate('admin.profile.passwordTitle') }}
    </h2>
    <p class="text-sm text-muted">
      {{ translate('admin.profile.passwordLead') }}
    </p>
    <form
      method="post"
      class="grid gap-3 sm:gap-4"
      novalidate
      @submit.prevent="saveAdminPassword"
    >
      <PasswordField
        :id="fieldIds.current"
        v-model="currentPassword"
        :label="translate('settings.currentPassword')"
        :error="fieldErrors.currentPassword"
      />
      <PasswordField
        :id="fieldIds.password"
        v-model="password"
        :label="translate('settings.newPassword')"
        autocomplete="new-password"
        show-rules
        admin
        :username="account.username"
        :name="account.name"
        :email="account.email"
        :error="fieldErrors.password"
      />
      <div
        v-if="ruleWarnings.length"
        class="glass-soft grid gap-1.5 border-warn/50 bg-warn/10 p-3 text-sm"
        role="alert"
      >
        <p class="font-semibold">
          ⚠ {{ translate('admin.profile.weakTitle') }}
        </p>
        <p class="text-muted">
          {{ translate('admin.profile.weakRulesBroken', { count: ruleWarnings.length }) }}
        </p>
        <ul class="grid list-disc gap-1 ps-5">
          <li
            v-for="warning in ruleWarnings"
            :key="warning"
          >
            {{ warning }}
          </li>
        </ul>
        <p class="text-muted">
          {{ translate('password.adminNote') }}
        </p>
      </div>
      <PasswordField
        :id="fieldIds.confirmation"
        v-model="passwordConfirm"
        :label="translate('settings.repeatPassword')"
        autocomplete="new-password"
        :error="fieldErrors.passwordConfirm"
      />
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
        >
          {{ translate('admin.profile.changePassword') }}
        </button>
      </div>
    </form>
  </section>
</template>
