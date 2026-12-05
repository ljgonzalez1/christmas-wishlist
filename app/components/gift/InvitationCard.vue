<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import type { SplitInvitationView } from '#shared/contracts/split'
import { FULL_SHARE_BP } from '#shared/domain/split-shares'
import type { InvitationOutcome, SplitAction } from '~/composables/invitation-answer'
import { useI18n } from '~/composables/i18n'

/**
 * A split invitation waiting for an answer (in the app or from the e-mailed link). The invitee picks the share
 * they cover with the slider and accepts, or declines. Opening it never answers anything: it takes a click.
 */
const props = defineProps<{ invitation: SplitInvitationView, isBusy: boolean, errorMessage: string, outcome: InvitationOutcome | null }>()
const emit = defineEmits<{ answer: [action: SplitAction, shareBasisPoints: number | null] }>()
const { translate, formatMoney, formatShare, formatDateTime } = useI18n()
const SHARE_STEP = TUNING.appComponentsGiftInvitationCard.SHARE_STEP

/** The inviter's suggestion, else an even split among everyone involved (rounded to whole percent). */
function computeInitialShare(): number {
  const suggested = props.invitation.suggestedBasisPoints
  const evenShare = Math.floor(FULL_SHARE_BP / (props.invitation.others.length + 2) / SHARE_STEP) * SHARE_STEP
  return Math.min(props.invitation.maxBasisPoints, suggested && suggested > 0 ? suggested : evenShare)
}

const share = ref(computeInitialShare())
const isOpen = computed(() => props.invitation.status === 'pending' && !props.invitation.expired)
const suggestedAmount = computed(() => Math.round(props.invitation.giftPrice * (props.invitation.suggestedBasisPoints ?? 0) / FULL_SHARE_BP))
const closedStateText = computed(() => {
  if (props.invitation.expired || props.invitation.status === 'expired') return translate('split.stateExpired')
  if (props.invitation.status === 'accepted') return translate('split.stateAccepted')
  if (props.invitation.status === 'rejected') return translate('split.stateRejected')
  return translate('split.stateCancelled')
})
</script>

<template>
  <article class="grid gap-3">
    <div class="glass-soft grid gap-1 p-3 sm:p-4">
      <p class="text-sm text-muted">
        {{ translate('split.invites', { inviter: invitation.inviterName }) }}
      </p>
      <p class="text-lg font-extrabold sm:text-xl">
        {{ invitation.giftName }}
      </p>
      <p class="text-muted">
        {{ translate('split.forOwner', { owner: invitation.ownerName, price: formatMoney(invitation.giftPrice) }) }}
      </p>
      <p
        v-if="invitation.suggestedBasisPoints"
        class="font-semibold"
      >
        {{ translate('split.proposedPct', { pct: formatShare(invitation.suggestedBasisPoints), amount: formatMoney(suggestedAmount) }) }}
      </p>
      <p
        v-if="invitation.message"
        class="mt-1 whitespace-pre-line italic"
      >
        “{{ invitation.message }}”
      </p>
      <p
        v-if="isOpen"
        class="mt-1 text-xs text-muted"
      >
        {{ translate('split.expiresOn', { date: formatDateTime(invitation.expiresAt) }) }}
      </p>
    </div>

    <div
      v-if="outcome"
      class="grid justify-items-center gap-2 text-center"
      role="status"
    >
      <LottiePlayer
        :name="outcome === 'accepted' ? 'success' : 'snowflake'"
        :loop="outcome !== 'accepted'"
        class="size-20"
      />
      <p class="font-semibold">
        {{ outcome === 'accepted' ? translate('api.splitAccepted') : translate('api.splitRejected') }}
      </p>
      <p
        v-if="outcome === 'accepted'"
        class="text-sm text-muted"
      >
        {{ translate('split.secret', { owner: invitation.ownerName }) }}
      </p>
    </div>
    <p
      v-else-if="!isOpen"
      class="glass-soft p-3 font-semibold"
    >
      {{ translate('split.already', { state: closedStateText }) }}
    </p>
    <template v-else>
      <ShareSlider
        v-model="share"
        :price="invitation.giftPrice"
        :max="invitation.maxBasisPoints"
        :others="invitation.others"
        :own-label="translate('split.you')"
        :rest-label="invitation.inviterName"
        :disabled="isBusy"
      />
      <p
        v-if="errorMessage"
        class="field-error ln-shake"
        role="alert"
      >
        {{ errorMessage }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-success"
          :disabled="isBusy || share < 1"
          @click="emit('answer', 'accept', share)"
        >
          {{ translate('split.acceptPct', { pct: formatShare(share) }) }}
        </button>
        <button
          type="button"
          class="btn btn-ghost"
          :disabled="isBusy"
          @click="emit('answer', 'reject', null)"
        >
          {{ translate('split.reject') }}
        </button>
      </div>
      <p class="text-sm text-muted">
        {{ translate('split.secret', { owner: invitation.ownerName }) }}
      </p>
    </template>
  </article>
</template>
