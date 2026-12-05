<script setup lang="ts">
import { useAsyncAction } from '~/composables/async-action'
import { useI18n } from '~/composables/i18n'
import { useCredentialService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { readLinkToken } from '~/utils/link-token'

/** Confirms a password change requested from Settings (e-mailed link). Every session closes afterwards. */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.passwordConfirmTitle') }))
const credentialService = useCredentialService()
const { leaveSession } = useSession()
const { isBusy, errorMessage, runAction } = useAsyncAction()
const token = readLinkToken(useRoute().query.token)
const resultMessage = ref('')

function confirmPasswordChange(): Promise<void> {
  return runAction(async () => {
    if (!token) return
    const result = await credentialService.confirmPasswordChange(token)
    if (result.signedOut) return leaveSession('credentialsChanged')
    resultMessage.value = result.message
  })
}
</script>

<template>
  <LinkConfirmation
    :title="translate('auth.passwordConfirmTitle')"
    :lead="translate('auth.passwordConfirmLead')"
    :button-label="translate('auth.passwordConfirmButton')"
    :is-link-valid="!!token"
    :is-busy="isBusy"
    :error-message="errorMessage"
    :result-message="resultMessage"
    @confirm="confirmPasswordChange"
  />
</template>
