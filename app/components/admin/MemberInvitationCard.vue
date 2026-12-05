<script setup lang="ts">
import type { InvitationView } from '#shared/contracts/invitations'
import { useI18n } from '~/composables/i18n'
import { useAdminMemberMailService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { isApiError } from '~/services/api/api-error'

/**
 * A member's invitation (16.9.0): the admin allows them to invite ONE person (by one e-mail they write), sees where
 * it stands and can cancel it while nobody used it (its link stops working).
 */
const props = defineProps<{ memberId: string, isActive: boolean }>()
const { translate, formatShortDate } = useI18n()
const service = useAdminMemberMailService()
const toast = useToast()
const invitation = ref<InvitationView | null>(null)
const isBusy = ref(false)
const canGrant = computed(() => props.isActive && !!invitation.value && ['none', 'accepted', 'expired', 'revoked'].includes(invitation.value.state))
const canRevoke = computed(() => invitation.value?.state === 'available' || invitation.value?.state === 'sent')
const statusLine = computed(() => {
  const current = invitation.value
  if (!current) return ''
  const formatOptionalDate = (value: string | null): string => (value ? formatShortDate(value) : '')
  if (current.state === 'available') return translate('membership.adminAvailable')
  if (current.state === 'sent') return translate('membership.adminSent', { email: current.email ?? '', date: formatOptionalDate(current.sentAt), expires: formatOptionalDate(current.expiresAt) })
  if (current.state === 'accepted') return translate('membership.adminAccepted', { username: current.acceptedUsername ?? '', date: formatOptionalDate(current.acceptedAt) })
  if (current.state === 'expired') return translate('membership.adminExpired', { email: current.email ?? '' })
  if (current.state === 'revoked') return translate('membership.adminRevoked')
  return translate('membership.adminNone')
})

async function run(action: () => Promise<InvitationView>, success: string): Promise<void> {
  isBusy.value = true
  try {
    invitation.value = await action()
    toast.showSuccess(success)
  }
  catch (error) {
    toast.showError(isApiError(error) ? error.message : translate('common.unknownError'))
  }
  finally {
    isBusy.value = false
  }
}

onMounted(async () => {
  invitation.value = await service.fetchInvitation(props.memberId).catch(() => null)
})
</script>

<template>
  <section
    v-if="invitation"
    class="card grid gap-2"
    :aria-label="translate('membership.adminTitle')"
  >
    <h2 class="section-title">
      ✉️ {{ translate('membership.adminTitle') }}
    </h2>
    <p>{{ statusLine }}</p>
    <div class="flex flex-wrap gap-2">
      <button
        v-if="canGrant"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isBusy"
        @click="run(() => service.grantInvitation(memberId), translate('membership.adminGranted'))"
      >
        {{ translate('membership.adminGrant') }}
      </button>
      <button
        v-if="canRevoke"
        type="button"
        class="btn btn-danger btn-sm"
        :disabled="isBusy"
        @click="run(() => service.revokeInvitation(memberId), translate('membership.adminRevokedDone'))"
      >
        {{ translate('membership.adminRevoke') }}
      </button>
    </div>
  </section>
</template>
