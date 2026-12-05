<script setup lang="ts">
import { useAsyncAction } from '~/composables/async-action'
import { useI18n } from '~/composables/i18n'
import { useCredentialService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { readLinkToken } from '~/utils/link-token'

/** Confirms an e-mail change from one of its two links (new and old address); the second one completes it. */
definePageMeta({ layout: 'auth' })
const { translate } = useI18n()
useHead(() => ({ title: translate('auth.emailConfirmTitle') }))
const credentialService = useCredentialService()
const { leaveSession } = useSession()
const { isBusy, errorMessage, runAction } = useAsyncAction()
const token = readLinkToken(useRoute().query.token)
const resultMessage = ref('')

function confirmEmailChange(): Promise<void> {
  return runAction(async () => {
    if (!token) return
    const result = await credentialService.confirmEmailChange(token)
    if (result.progress === 'done' && result.signedOut) return leaveSession('credentialsChanged')
    resultMessage.value = result.message
  })
}
</script>

<template>
  <LinkConfirmation
    :title="translate('auth.emailConfirmTitle')"
    :button-label="translate('auth.emailConfirmButton')"
    :is-link-valid="!!token"
    :is-busy="isBusy"
    :error-message="errorMessage"
    :result-message="resultMessage"
    @confirm="confirmEmailChange"
  />
</template>
