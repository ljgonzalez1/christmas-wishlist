<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useMembershipService } from '~/composables/services'
import { useSession } from '~/composables/session'
import { useToast } from '~/composables/toast'

/**
 * After signing up (16.9.0): a clear notice, accepted once, that nothing on a gift list is guaranteed — the site only
 * orients whoever wants to give. Every account created from 16.9.0 on sees it at its first visits until it accepts.
 */
const { translate } = useI18n()
const { isMember } = useSession()
const service = useMembershipService()
const toast = useToast()
const isOpen = ref(false)
const isBusy = ref(false)

async function checkPending(): Promise<void> {
  if (!isMember.value) return
  isOpen.value = (await service.fetchExpectations().catch(() => ({ pending: false }))).pending
}

async function accept(): Promise<void> {
  isBusy.value = true
  try {
    await service.acceptExpectations()
    isOpen.value = false
  }
  catch {
    toast.showError(translate('common.unknownError'))
  }
  finally {
    isBusy.value = false
  }
}

onMounted(() => void checkPending())
watch(isMember, (isNow) => {
  if (isNow) void checkPending()
})
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="translate('membership.expectationsTitle')"
    :dismissible="false"
    @close="isOpen = false"
  >
    <div class="grid gap-3">
      <p class="rounded-2xl border-2 border-gold-500 bg-gold-300/25 p-3 text-lg font-extrabold dark:bg-gold-600/15">
        {{ translate('membership.expectationsLead') }}
      </p>
      <ul class="grid list-disc gap-1.5 ps-5">
        <li>{{ translate('membership.expectationsGuide') }}</li>
        <li>{{ translate('membership.expectationsNoPromise') }}</li>
        <li>{{ translate('membership.expectationsSurprise') }}</li>
      </ul>
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="isBusy"
        @click="accept"
      >
        {{ translate('membership.expectationsAccept') }}
      </button>
    </template>
  </BaseModal>
</template>
