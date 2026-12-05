<script setup lang="ts">
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSessionService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'
import { clearPrivateCaches } from '~/utils/site-storage'

/** Permanent notice while the admin sees the app as a member, with a button to go back. */
const { account, impersonator } = useSession()
const sessionService = useSessionService()
const { translate } = useI18n()
const toast = useToast()
const isLeaving = ref(false)

/** Back to the admin's own session; a full reload drops everything loaded as the member. */
async function returnToAdminAccount(): Promise<void> {
  isLeaving.value = true
  try {
    await sessionService.endImpersonation()
    await clearPrivateCaches()
    await navigateTo(PAGE_PATHS.adminUsers, { external: true })
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
    isLeaving.value = false
  }
}
</script>

<template>
  <div
    v-if="impersonator && account"
    role="status"
    class="relative z-50 bg-gold-400 text-night"
  >
    <div class="container-app flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1.5 text-center text-xs font-bold pt-safe sm:py-2 sm:text-sm">
      <span class="min-w-0">{{ translate('impersonation.banner', { username: account.username, name: account.name }) }}</span>
      <button
        type="button"
        class="btn btn-sm min-h-8 bg-night text-white"
        :disabled="isLeaving"
        @click="returnToAdminAccount"
      >
        {{ translate('impersonation.back') }}
      </button>
    </div>
  </div>
</template>
