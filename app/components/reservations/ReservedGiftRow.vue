<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { buildMemberPath } from '#shared/constants/routes'
import { RESERVATION_STATUSES, type ReservationStatus } from '#shared/constants/statuses'
import { useGiftDetailDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'

/**
 * One gift the member gives: photo, who it is for, price, own share and the purchase stage. Inside a combined gift's
 * group (16.9.0) it leaves out what the group already says and shows how many units of it are given.
 */
withDefaults(defineProps<{ gift: Gift, viewerShare: number, peopleCount: number, isInSet?: boolean }>(), { isInSet: false })
const emit = defineEmits<{ zoom: [], changeStatus: [status: ReservationStatus] }>()
const { translate, formatMoney, describeGiftName, describeGiftPrice } = useI18n()
const { openGiftDetail } = useGiftDetailDialog()

function emitStatusChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const status = RESERVATION_STATUSES.find(candidate => candidate === value)
  if (status) emit('changeStatus', status)
}
</script>

<template>
  <li class="glass-soft grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2.5 p-2.5 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-3 sm:p-3">
    <button
      type="button"
      class="size-14 overflow-hidden rounded-xl bg-surface-soft sm:size-18"
      :aria-label="translate('reservations.zoomOf', { name: describeGiftName(gift) })"
      @click="emit('zoom')"
    >
      <GiftPhoto
        :url="gift.photoUrl"
        :is-fixed-picture="gift.kind !== 'item'"
        :name="describeGiftName(gift)"
        decorative
        class="size-full"
      />
    </button>
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="text-left font-bold hover:underline"
          @click="openGiftDetail(gift.id, gift)"
        >
          {{ describeGiftName(gift) }}
        </button>
        <span class="flex items-center gap-1.5">
          <StarsBadge
            :priority="gift.priority"
            size="sm"
          />
          <SecondhandBadge
            v-if="gift.secondhandOk && gift.kind === 'item'"
            size="sm"
          />
        </span>
      </div>
      <p
        v-if="gift.group && !isInSet"
        class="text-sm font-semibold text-primary"
      >
        {{ translate(gift.group.kind === 'set' ? 'sets.elementOf' : 'groups.optionOf', { name: gift.group.name }) }}
      </p>
      <p
        v-if="!isInSet || peopleCount > 1 || (gift.reservation && !gift.reservation.reservedByMe)"
        class="text-sm text-muted"
      >
        <span v-if="!isInSet">{{ translate('reservations.colFor') }}: <NuxtLink
          :to="buildMemberPath(gift.ownerPublicId)"
          class="link"
        >{{ gift.ownerName }}</NuxtLink></span>
        <span v-if="peopleCount > 1"> · {{ translate('split.people', { count: peopleCount }) }}</span>
        <span v-if="gift.reservation && !gift.reservation.reservedByMe"> · {{ translate('reservations.reservedBy', { name: gift.reservation.reserverName }) }}</span>
      </p>
      <p class="mt-1 text-sm">
        <span v-if="(gift.reservation?.quantity ?? 1) > 1">{{ translate('sets.unitsCount', { count: gift.reservation?.quantity ?? 1 }) }} · </span>{{ translate('reservations.colPrice') }}: <strong>{{ describeGiftPrice(gift) }}</strong> · {{ translate('reservations.colShare') }}: <strong>{{ formatMoney(viewerShare) }}</strong>
      </p>
    </div>
    <div class="col-span-2 sm:col-span-1">
      <select
        v-if="gift.reservation?.reservedByMe"
        class="input min-h-10 py-1.5 text-sm"
        :value="gift.reservation.status"
        :aria-label="translate('reservations.statusOf', { name: describeGiftName(gift) })"
        @change="emitStatusChange"
      >
        <option
          v-for="status in RESERVATION_STATUSES"
          :key="status"
          :value="status"
        >
          {{ translate(`reservationStatus.${status}`) }}
        </option>
      </select>
      <span
        v-else-if="gift.reservation"
        class="chip"
      >{{ translate(`reservationStatus.${gift.reservation.status}`) }}</span>
    </div>
  </li>
</template>
