<script setup lang="ts">
import type { Gift, GiftReservation } from '#shared/contracts/gift'
import type { SplitParticipant } from '#shared/contracts/split'
import { FULL_SHARE_BP } from '#shared/domain/split-shares'
import { useConfirmDialog } from '~/composables/confirm-dialog'
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSplitService } from '~/composables/services'
import { useToast } from '~/composables/toast'
import { readFailureMessage } from '~/utils/failure-message'

/** One person sharing the gift: status, share and amount; the viewer can change their own share or leave. */
const props = defineProps<{ gift: Gift, reservation: GiftReservation, participant: SplitParticipant }>()
const emit = defineEmits<{ updated: [gift: Gift], leave: [] }>()
const { translate, formatMoney, formatShare, formatDateTime } = useI18n()
const splitService = useSplitService()
const toast = useToast()
const { requestConfirmation } = useConfirmDialog()
const { invalidateGiftLists } = useGiftListVersion()
const isEditingShare = ref(false)
const ownShare = ref(0)
const isSaving = ref(false)
const isAcceptedOrPending = computed(() => props.participant.status === 'accepted' || props.participant.status === 'pending')
const otherShares = computed(() => props.reservation.participants
  .filter(participant => participant.status === 'accepted' && !participant.isMe)
  .map(participant => ({ name: participant.name, shareBasisPoints: participant.shareBasisPoints ?? 0 })))
const maxOwnShare = computed(() => FULL_SHARE_BP - otherShares.value.reduce((total, other) => total + other.shareBasisPoints, 0))
const shownShare = computed(() => (props.participant.status === 'accepted' ? props.participant.shareBasisPoints : props.participant.suggestedBasisPoints))

function startEditingShare(): void {
  ownShare.value = props.participant.shareBasisPoints ?? 0
  isEditingShare.value = true
}

async function saveOwnShare(): Promise<void> {
  isSaving.value = true
  try {
    emit('updated', await splitService.updateOwnShare(props.gift.id, ownShare.value))
    isEditingShare.value = false
    toast.showSuccess(translate('split.shareSaved'))
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
  finally {
    isSaving.value = false
  }
}

/** The reserver cancels an invitation, or the viewer leaves the split. */
async function withdrawParticipant(isLeaving: boolean): Promise<void> {
  const isConfirmed = await requestConfirmation({
    title: translate(isLeaving ? 'split.leaveTitle' : 'split.cancelTitle'),
    message: translate(isLeaving ? 'split.leaveMsg' : 'split.cancelMsg'),
    confirmLabel: translate(isLeaving ? 'split.leaveBtn' : 'split.cancelBtn'),
    isDanger: true,
  })
  if (!isConfirmed) return
  try {
    await splitService.cancelInvitation(props.gift.id, props.participant.id)
    toast.showSuccess(translate(isLeaving ? 'split.left' : 'split.cancelled'))
    invalidateGiftLists()
    if (isLeaving) emit('leave')
  }
  catch (error) {
    toast.showError(readFailureMessage(error, translate('common.unknownError')))
  }
}
</script>

<template>
  <li class="glass-soft grid gap-2 px-3 py-2">
    <div class="flex flex-wrap items-center gap-2">
      <UserAvatar
        :name="participant.name"
        :url="participant.avatarUrl"
        size="sm"
      />
      <span class="min-w-0 flex-1 font-semibold">{{ participant.isMe ? translate('split.you') : participant.name }}</span>
      <span class="chip">{{ translate(`split.st.${participant.status}`) }}</span>
      <span class="tabular-nums text-sm text-muted">{{ formatShare(shownShare) }}</span>
      <span class="ml-auto text-right font-semibold tabular-nums">{{ participant.amount !== null ? formatMoney(participant.amount) : '—' }}</span>
    </div>
    <p
      v-if="participant.status === 'pending' && participant.expiresAt"
      class="text-xs text-muted"
    >
      {{ translate('split.expiresOn', { date: formatDateTime(participant.expiresAt) }) }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-if="participant.isMe && participant.status === 'accepted' && !isEditingShare"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="startEditingShare"
      >
        {{ translate('split.changeShare') }}
      </button>
      <button
        v-if="reservation.reservedByMe && isAcceptedOrPending"
        type="button"
        class="btn btn-danger btn-sm"
        @click="withdrawParticipant(false)"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        v-if="participant.isMe && isAcceptedOrPending"
        type="button"
        class="btn btn-danger btn-sm"
        @click="withdrawParticipant(true)"
      >
        {{ translate('split.leaveBtn') }}
      </button>
    </div>
    <div
      v-if="participant.isMe && isEditingShare"
      class="grid gap-3"
    >
      <ShareSlider
        v-model="ownShare"
        :price="gift.price ?? 0"
        :max="maxOwnShare"
        :others="otherShares"
        :own-label="translate('split.you')"
        :rest-label="reservation.reserverName"
      />
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="isSaving || ownShare < 1"
          @click="saveOwnShare"
        >
          {{ translate('common.save') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="isEditingShare = false"
        >
          {{ translate('common.cancel') }}
        </button>
      </div>
    </div>
  </li>
</template>
