<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useFormErrors } from '~/composables/form-errors'
import { useI18n } from '~/composables/i18n'
import { useNewPasswordFields } from '~/composables/new-password-fields'
import { useCredentialService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { readLinkToken } from '~/utils/link-token'

/** New password with the e-mailed link (also when the admin requires it). Every session closes afterwards. */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.resetTitle') }))
const credentialService = useCredentialService()
const { leaveSession } = useSession()
const token = readLinkToken(useRoute().query.token)
const { password, passwordConfirm, decision, findPasswordProblems } = useNewPasswordFields(() => null)
const { fieldErrors, formError, clearErrors, showFailure } = useFormErrors()
const resultMessage = ref('')
const isBusy = ref(false)

async function resetPassword(): Promise<void> {
  clearErrors()
  fieldErrors.value = findPasswordProblems()
  if (!token || Object.keys(fieldErrors.value).length > 0) return
  isBusy.value = true
  try {
    const result = await credentialService.resetPassword({ token, password: password.value, passwordConfirm: passwordConfirm.value })
    if (result.signedOut) return await leaveSession('credentialsChanged')
    resultMessage.value = result.message
  }
  catch (error) {
    showFailure(error)
  }
  finally {
    isBusy.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ translate('auth.resetTitle') }}
    </h1>
    <div
      v-if="!token"
      class="mt-4 grid gap-3"
    >
      <p class="field-error">
        {{ translate('auth.resetBad') }}
      </p>
      <NuxtLink
        :to="PAGE_PATHS.forgotPassword"
        class="btn btn-ghost w-fit"
      >
        {{ translate('auth.requestAnother') }}
      </NuxtLink>
    </div>
    <div
      v-else-if="resultMessage"
      class="mt-4 grid gap-3"
    >
      <p
        role="status"
        class="glass-soft border-ok/40 bg-ok/10 p-3 font-semibold sm:p-4"
      >
        {{ resultMessage }}
      </p>
      <NuxtLink
        :to="PAGE_PATHS.signIn"
        class="btn btn-primary w-fit"
      >
        {{ translate('auth.goLogin') }}
      </NuxtLink>
    </div>
    <form
      v-else
      method="post"
      class="mt-4 grid gap-3 sm:mt-6 sm:gap-4"
      novalidate
      @submit.prevent="resetPassword"
    >
      <NewPasswordFields
        v-model="password"
        v-model:confirmation="passwordConfirm"
        v-model:decision="decision"
        :errors="fieldErrors"
      />
      <p
        v-if="formError"
        class="field-error"
        role="alert"
      >
        {{ formError }}
      </p>
      <button
        type="submit"
        class="btn btn-primary w-full"
        :disabled="isBusy"
      >
        {{ translate('auth.savePassword') }}
      </button>
    </form>
  </div>
</template>
