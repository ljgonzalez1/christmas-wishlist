<script setup lang="ts">
import type { InvitationView } from '#shared/contracts/invitations'
import { invitationSendSchema } from '#shared/validation/invitations'
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useI18n } from '~/composables/i18n'
import { useMembershipService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { isApiError } from '~/services/api/api-error'

/**
 * The member's one invitation (16.9.0), once the admin allowed it: the address, a confirmation, and afterwards where
 * it stands (sent, accepted, expired). `onlyWhenAvailable` shows it only while it can still be sent (home page).
 */
const props = withDefaults(defineProps<{ onlyWhenAvailable?: boolean }>(), { onlyWhenAvailable: false })
const { translate, formatShortDate } = useI18n()
const service = useMembershipService()
const toast = useToast()
const { requestConfirmation } = useConfirmDialog()
const invitation = ref<InvitationView | null>(null)
const email = ref('')
const error = ref('')
const isBusy = ref(false)
const ids = { email: useId(), error: useId() }
const isShown = computed(() => {
  const state = invitation.value?.state ?? 'none'
  return props.onlyWhenAvailable ? state === 'available' : state !== 'none'
})
const statusLine = computed(() => {
  const current = invitation.value
  if (!current) return ''
  const target = current.email ?? ''
  if (current.state === 'sent') return translate('membership.inviteSent', { email: target, date: current.expiresAt ? formatShortDate(current.expiresAt) : '' })
  if (current.state === 'accepted') return translate('membership.inviteAccepted', { email: target })
  if (current.state === 'expired') return translate('membership.inviteExpired', { email: target })
  if (current.state === 'revoked') return translate('membership.inviteRevoked')
  return ''
})

async function send(): Promise<void> {
  const parsed = invitationSendSchema.safeParse({ email: email.value })
  error.value = parsed.success ? '' : translate('validation.email')
  if (!parsed.success) return
  const isConfirmed = await requestConfirmation({
    title: translate('membership.inviteTitle'), message: translate('membership.inviteConfirm', { email: parsed.data.email }), confirmLabel: translate('membership.inviteSend'),
  })
  if (!isConfirmed) return
  isBusy.value = true
  try {
    invitation.value = await service.sendInvitation(parsed.data.email)
    toast.showSuccess(statusLine.value)
  }
  catch (failure) {
    error.value = isApiError(failure) ? Object.values(failure.fieldErrors)[0] ?? failure.message : translate('common.unknownError')
  }
  finally {
    isBusy.value = false
  }
}

onMounted(async () => {
  invitation.value = await service.fetchInvitation().catch(() => null)
})
</script>

<template>
  <section
    v-if="isShown && invitation"
    class="card grid gap-3"
    :aria-label="translate('membership.inviteTitle')"
  >
    <h2 class="section-title">
      ✉️ {{ translate('membership.inviteTitle') }}
    </h2>
    <form
      v-if="invitation.state === 'available'"
      method="post"
      class="grid gap-2"
      novalidate
      @submit.prevent="send"
    >
      <p>{{ translate('membership.inviteLead') }}</p>
      <label
        :for="ids.email"
        class="label"
      >{{ translate('membership.inviteEmail') }}<RequiredMark :is-required="true" /></label>
      <div class="flex flex-wrap gap-2">
        <input
          :id="ids.email"
          v-model="email"
          type="email"
          autocomplete="off"
          class="input min-w-56 flex-1"
          required
          :aria-invalid="!!error"
          :aria-describedby="error ? ids.error : undefined"
        >
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="isBusy"
        >
          {{ translate('membership.inviteSend') }}
        </button>
      </div>
      <FieldError
        :id="ids.error"
        :message="error || undefined"
      />
    </form>
    <p
      v-else
      class="font-semibold"
    >
      {{ statusLine }}
    </p>
  </section>
</template>
