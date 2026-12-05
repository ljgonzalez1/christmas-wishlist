<script setup lang="ts">
import { PASSWORD_RESET_TTL_MINUTES } from '#shared/constants/limits'
import { PAGE_PATHS } from '#shared/constants/routes'
import { forgotPasswordSchema } from '#shared/validation/auth'
import { useAsyncAction } from '~/composables/async-action'
import { useI18n } from '~/composables/i18n'
import { useCredentialService } from '~/composables/services'
import { getClientInstanceId } from '~/utils/client-instance'

definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.forgotTitle') }))
const credentialService = useCredentialService()
const { isBusy, errorMessage, runAction } = useAsyncAction()
const loginFieldId = useId()
const login = ref('')
const resultMessage = ref('')

async function requestPasswordReset(): Promise<void> {
  const parsed = forgotPasswordSchema.safeParse({ login: login.value, instanceId: getClientInstanceId() })
  if (!parsed.success) {
    errorMessage.value = translate('auth.loginMissing')
    return
  }
  await runAction(async () => {
    resultMessage.value = (await credentialService.requestPasswordReset(parsed.data)).message
  })
}
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ translate('auth.forgotTitle') }}
    </h1>
    <p class="mt-1 text-muted">
      {{ translate('auth.forgotLead', { minutes: PASSWORD_RESET_TTL_MINUTES }) }}
    </p>
    <p
      v-if="resultMessage"
      role="status"
      class="glass-soft mt-4 border-ok/40 bg-ok/10 p-3 font-semibold sm:p-4"
    >
      {{ resultMessage }}
    </p>
    <form
      v-else
      method="post"
      class="mt-4 grid gap-3 sm:mt-6 sm:gap-4"
      novalidate
      @submit.prevent="requestPasswordReset"
    >
      <div>
        <label
          :for="loginFieldId"
          class="label"
        >{{ translate('auth.loginField') }}<RequiredMark :is-required="true" /></label>
        <input
          :id="loginFieldId"
          v-model="login"
          class="input"
          autocomplete="username"
          autocapitalize="off"
          maxlength="320"
          required
        >
      </div>
      <p
        v-if="errorMessage"
        class="field-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>
      <button
        type="submit"
        class="btn btn-primary w-full"
        :disabled="isBusy"
      >
        {{ translate('auth.sendLink') }}
      </button>
      <RequiredLegend class="col-span-full" />
    </form>
    <NuxtLink
      :to="PAGE_PATHS.signIn"
      class="link mt-4 inline-block text-sm sm:mt-6"
    >
      {{ translate('auth.backToLogin') }}
    </NuxtLink>
  </div>
</template>
