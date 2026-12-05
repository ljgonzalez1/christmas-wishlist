<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import type { ReservationStatus } from '#shared/constants/statuses'
import { describeReleaseChoice } from '#shared/domain/gift-units'
import { useGiftActions } from '~/composables/gift-actions'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Everybody but the owner: reserve free units (or a gift card), or follow and share what is already covered, and
 * release it (all, or some units when allowed) if the admin lets givers release.
 */
const props = defineProps<{ gift: Gift }>()
const emit = defineEmits<{ updated: [gift: Gift], saveTracking: [status: ReservationStatus | null, note: string, paidAmount?: number | null], leave: [] }>()
const { translate, formatDate, formatMoney } = useI18n()
const { releaseGift } = useGiftActions()
const settings = useSiteSettings()
const releaseId = useId()
const isMine = computed(() => props.gift.reservation?.reservedByMe === true)
// An element of a set is given with the whole set, from the set (16.8.0)
const canTake = computed(() => props.gift.group?.kind !== 'set' && (props.gift.units.free ?? 0) > 0 && (!props.gift.reservation || isMine.value))
const releaseChoice = computed(() => {
  const { quantity, free, held, partialOk } = props.gift.units
  return describeReleaseChoice({ quantity, reservedTotal: quantity - (free ?? 0), heldByViewer: held }, { quantityMode: settings.value.quantityMode, partialOk })
})
const releaseUnits = ref(releaseChoice.value?.preset ?? 1)
watch(releaseChoice, next => (releaseUnits.value = next?.preset ?? 1))
</script>

<template>
  <GiftTakePanel
    v-if="canTake"
    :gift="gift"
  />
  <div
    v-if="gift.reservation"
    class="grid gap-4"
  >
    <p class="glass-soft border-ok/40 bg-ok/10 p-3 font-semibold">
      <template v-if="isMine">
        {{ translate('giftDetail.reservedByMeOn', { date: formatDate(gift.reservation.reservedAt) }) }}
        <span
          v-if="gift.reservation.amount !== null"
          class="block"
        >{{ translate('gift.cardAmount', { amount: formatMoney(gift.reservation.amount) }) }}</span>
        <span
          v-else-if="gift.units.quantity > 1"
          class="block"
        >{{ translate('gift.unitsHeld', { count: gift.reservation.quantity, total: gift.units.quantity }) }}</span>
      </template>
      <template v-else>
        {{ translate('giftDetail.sharedWith', { name: gift.reservation.reserverName }) }}
      </template>
    </p>
    <ReservationTracking
      v-if="isMine"
      :reservation="gift.reservation"
      @save="(status, note, paidAmount) => emit('saveTracking', status, note, paidAmount)"
    />
    <SplitPanel
      :gift="gift"
      :reservation="gift.reservation"
      @updated="updated => emit('updated', updated)"
      @leave="emit('leave')"
    />
    <div
      v-if="isMine && settings.allowRelease && releaseChoice"
      class="grid gap-2"
    >
      <template v-if="releaseChoice.min < releaseChoice.max">
        <label
          :for="releaseId"
          class="label"
        >{{ translate('giftDetail.releaseQuestion') }}<RequiredMark :is-required="true" /></label>
        <UnitsStepper
          :id="releaseId"
          v-model="releaseUnits"
          :min="releaseChoice.min"
          :max="releaseChoice.max"
        />
      </template>
      <p
        v-else-if="releaseChoice.max > 1"
        class="hint"
      >
        {{ translate('giftDetail.releasesAll', { count: releaseChoice.max }) }}
      </p>
      <button
        type="button"
        class="btn btn-danger w-full sm:w-fit"
        @click="releaseGift(gift, releaseChoice.min < releaseChoice.max ? releaseUnits : undefined)"
      >
        {{ translate('giftDetail.releaseBtn') }}
      </button>
    </div>
  </div>
</template>
