<script setup lang="ts">
import type { GiftReservation } from '#shared/contracts/gift'
import { RESERVATION_STATUSES, type ReservationStatus } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/**
 * The reserver's private tracking: stage (reserved → bought → wrapped → delivered), a note and, once bought, the
 * price they really paid (it may differ from the asked one; their budget counts it instead).
 */
const props = defineProps<{ reservation: GiftReservation }>()
const emit = defineEmits<{ save: [status: ReservationStatus | null, note: string, paidAmount?: number | null] }>()
const { translate, formatMoney } = useI18n()
const noteId = useId()
const paidId = useId()
const paidHintId = useId()
const note = ref(props.reservation.note ?? '')
const paid = ref<number | null>(props.reservation.paidAmount)
const isBought = computed(() => props.reservation.status !== 'reserved')

watch(() => props.reservation.note, (saved) => {
  note.value = saved ?? ''
})
watch(() => props.reservation.paidAmount, (saved) => {
  paid.value = saved
})

function saveNoteWhenChanged(): void {
  if (note.value !== (props.reservation.note ?? '')) emit('save', null, note.value)
}

function savePaidWhenChanged(): void {
  if (paid.value !== props.reservation.paidAmount) emit('save', null, note.value, paid.value)
}
</script>

<template>
  <div class="grid gap-3">
    <h3 class="label">
      {{ translate('giftDetail.tracking') }}
    </h3>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="status in RESERVATION_STATUSES"
        :key="status"
        type="button"
        class="btn btn-sm"
        :class="reservation.status === status ? 'btn-primary' : 'btn-ghost'"
        :aria-pressed="reservation.status === status"
        @click="emit('save', status, note)"
      >
        {{ translate(`reservationStatus.${status}`) }}
      </button>
    </div>
    <div v-if="isBought">
      <label
        :for="paidId"
        class="label"
      >{{ translate('giftDetail.paidAmount') }}<RequiredMark :is-required="false" /></label>
      <MoneyInput
        :id="paidId"
        v-model="paid"
        :describedby="paidHintId"
        @focusout="savePaidWhenChanged"
      />
      <p
        :id="paidHintId"
        class="hint"
      >
        {{ translate('giftDetail.paidAmountHint', { asked: formatMoney(reservation.amount ?? reservation.reserverAmount) }) }}
      </p>
    </div>
    <div>
      <label
        :for="noteId"
        class="label"
      >{{ translate('giftDetail.privateNote') }}<RequiredMark :is-required="false" /></label>
      <textarea
        :id="noteId"
        v-model="note"
        class="input"
        maxlength="500"
        :placeholder="translate('giftDetail.privateNotePh')"
        @blur="saveNoteWhenChanged"
      />
    </div>
  </div>
</template>
