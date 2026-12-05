<script setup lang="ts">
import { useForcedPasswordChange } from '~/composables/forced-password-change'
import { useI18n } from '~/composables/i18n'
import { useSession } from '~/composables/session'

definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.mustChangeTitle') }))
const { signOut } = useSession()
const { account, currentPassword, newPassword, errors, isBusy, resendPasswordLink, changePasswordHere } = useForcedPasswordChange()
const { password, passwordConfirm, decision } = newPassword
const { fieldErrors, formError } = errors
const currentFieldId = useId()
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <h1 class="title-display text-fluid-h1">
      {{ translate('auth.mustChangeTitle') }}
    </h1>
    <template v-if="account?.email">
      <p>{{ translate('auth.mustChangeLead', { email: account.email }) }}</p>
      <p
        v-if="formError"
        class="field-error"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isBusy"
          @click="resendPasswordLink"
        >
          {{ translate('auth.resendReset') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost"
          @click="signOut"
        >
          {{ translate('nav.logout') }}
        </button>
      </div>
    </template>
    <form
      v-else
      method="post"
      class="grid gap-3 sm:gap-4"
      novalidate
      @submit.prevent="changePasswordHere"
    >
      <p>{{ translate('auth.mustChangeLeadNoEmail') }}</p>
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
        :username="account?.username"
        :name="account?.name"
        :errors="fieldErrors"
      />
      <p
        v-if="formError"
        class="field-error"
        role="alert"
      >
        {{ formError }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isBusy"
        >
          {{ translate('settings.changePassword') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost"
          @click="signOut"
        >
          {{ translate('nav.logout') }}
        </button>
      </div>
      <RequiredLegend class="col-span-full" />
    </form>
  </div>
</template>
