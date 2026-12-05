<script setup lang="ts">
import type { Gift, GiftReservation } from '#shared/contracts/gift'
import { FULL_SHARE_BP } from '#shared/domain/split-shares'
import { useI18n } from '~/composables/i18n'

/**
 * Sharing a reserved gift among 2+ people: who covers what, the viewer's own reveal choice, the reserver's
 * invitation form and the history. Each person chooses their own share (never more than 100 % in total, checked
 * here, on the server and in the database); the reserver covers whatever is left.
 */
const props = defineProps<{ gift: Gift, reservation: GiftReservation }>()
const emit = defineEmits<{ updated: [gift: Gift], leave: [] }>()
const { translate, formatMoney, formatShare } = useI18n()
const ACTIVE_STATUSES = ['pending', 'accepted', 'suspended']
const activeParticipants = computed(() => props.reservation.participants.filter(participant => ACTIVE_STATUSES.includes(participant.status)))
const pastParticipants = computed(() => props.reservation.participants.filter(participant => !ACTIVE_STATUSES.includes(participant.status)))
const ownParticipation = computed(() => props.reservation.participants.find(participant => participant.isMe) ?? null)
const ownRevealChoice = computed(() => {
  if (props.reservation.reservedByMe) return { canChoose: true, isRevealed: !!props.reservation.revealGiver }
  const participation = ownParticipation.value
  return { canChoose: participation?.status === 'accepted', isRevealed: !!participation?.revealToOwner }
})
const hasPartialFreeShare = computed(() => props.reservation.freeBasisPoints > 0 && props.reservation.freeBasisPoints < FULL_SHARE_BP)
</script>

<template>
  <section class="grid gap-4">
    <h3 class="label">
      {{ translate('split.title') }}
    </h3>
    <ul class="grid gap-2">
      <li class="glass-soft flex flex-wrap items-center gap-2 px-3 py-2">
        <span class="min-w-0 flex-1 font-semibold">{{ reservation.reservedByMe ? translate('split.youReserved') : reservation.reserverName }}</span>
        <span class="tabular-nums text-sm text-muted">{{ formatShare(reservation.reserverShareBasisPoints) }}</span>
        <span class="w-28 text-right font-semibold tabular-nums">{{ formatMoney(reservation.reserverAmount) }}</span>
      </li>
      <SplitParticipantRow
        v-for="participant in activeParticipants"
        :key="participant.id"
        :gift="gift"
        :reservation="reservation"
        :participant="participant"
        @updated="updated => emit('updated', updated)"
        @leave="emit('leave')"
      />
    </ul>
    <p
      v-if="reservation.reservedByMe && !activeParticipants.length"
      class="text-sm text-muted"
    >
      {{ translate('split.none') }}
    </p>
    <p
      v-if="hasPartialFreeShare"
      class="text-sm text-muted"
    >
      {{ translate('split.free', { pct: formatShare(reservation.freeBasisPoints) }) }}
    </p>
    <RevealToggle
      v-if="ownRevealChoice.canChoose"
      :gift="gift"
      :is-revealed="ownRevealChoice.isRevealed"
      @updated="updated => emit('updated', updated)"
    />
    <SplitInviteForm
      v-if="reservation.reservedByMe"
      :gift="gift"
      :reservation="reservation"
      @updated="updated => emit('updated', updated)"
    />
    <details
      v-if="pastParticipants.length"
      class="text-sm"
    >
      <summary class="cursor-pointer font-semibold text-muted">
        {{ translate('split.history', { count: pastParticipants.length }) }}
      </summary>
      <ul class="mt-2 grid gap-1">
        <li
          v-for="participant in pastParticipants"
          :key="participant.id"
          class="flex gap-2"
        >
          <span class="min-w-0 flex-1">{{ participant.name }}</span>
          <span class="chip">{{ translate(`split.st.${participant.status}`) }}</span>
        </li>
      </ul>
    </details>
  </section>
</template>
