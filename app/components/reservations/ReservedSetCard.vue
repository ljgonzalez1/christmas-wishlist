<script setup lang="ts">
import type { Gift, GiftGroupRef } from '#shared/contracts/gift'
import { buildMemberPath } from '#shared/constants/routes'
import { RESERVATION_STATUSES, type ReservationStatus } from '#shared/constants/statuses'
import { useGiftGroupDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { summarizeSetProgress, useSetProgress } from '~/composables/set-progress'

/**
 * A combined gift the member gives (16.9.0), as one group in their list: the marker, who it is for, the summed price
 * and own share of what they chose, how far the purchase got, every element with its own stage, and one control to
 * move every element to the same stage.
 */
const props = defineProps<{ group: GiftGroupRef, gifts: Gift[], computeViewerShare: (gift: Gift) => number, countPeople: (gift: Gift) => number }>()
const emit = defineEmits<{ zoom: [gift: Gift], changeStatus: [gift: Gift, status: ReservationStatus] }>()
const { translate, formatMoney } = useI18n()
const { openGiftGroup } = useGiftGroupDialog()
const { describeSetProgress } = useSetProgress()
const first = computed(() => props.gifts[0]!)
// 16.14.0: a pack's money and gift cards count the amount given for them (all their units)
const priceTotal = computed(() => props.gifts.reduce((sum, gift) => sum + (gift.reservation?.amount ?? (gift.price ?? 0) * (gift.reservation?.quantity ?? 1)), 0))
const shareTotal = computed(() => props.gifts.reduce((sum, gift) => sum + props.computeViewerShare(gift), 0))
const progress = computed(() => summarizeSetProgress(props.gifts))
const ownGifts = computed(() => props.gifts.filter(gift => gift.reservation?.reservedByMe))
const isComplete = computed(() => !!progress.value && progress.value.bought === progress.value.total)
const bulkId = useId()

function changeEvery(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const status = RESERVATION_STATUSES.find(candidate => candidate === value)
  if (!status) return
  for (const gift of ownGifts.value) if (gift.reservation?.status !== status) emit('changeStatus', gift, status)
  ;(event.target as HTMLSelectElement).value = ''
}
</script>

<template>
  <li class="grid gap-2 rounded-2xl border-2 border-gold-400/70 p-2 sm:p-3 dark:border-gold-600/70">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="grid min-w-0 gap-0.5">
        <CombinedBadge
          class="justify-self-start"
          :text="translate('sets.marker')"
        />
        <button
          type="button"
          class="text-left text-lg font-extrabold hover:underline"
          @click="openGiftGroup(group, gifts)"
        >
          {{ group.name }}
        </button>
        <p class="text-sm text-muted">
          {{ translate('reservations.colFor') }}: <NuxtLink
            :to="buildMemberPath(first.ownerPublicId)"
            class="link"
          >{{ first.ownerName }}</NuxtLink>
          · {{ translate('sets.chip', { count: gifts.length }) }}
        </p>
        <p class="text-sm">
          {{ translate('sets.chosenPrice') }}: <strong>{{ formatMoney(priceTotal) }}</strong> · {{ translate('reservations.colShare') }}: <strong>{{ formatMoney(shareTotal) }}</strong>
        </p>
      </div>
      <div class="grid justify-items-end gap-1.5">
        <span
          v-if="progress"
          class="chip"
          :class="isComplete ? 'border-ok/40 text-ok' : 'border-gold-500/50'"
        >{{ describeSetProgress(gifts) }}</span>
        <select
          v-if="ownGifts.length > 1"
          :id="bulkId"
          class="input min-h-9 w-auto py-1 text-sm"
          :aria-label="translate('sets.allStatus', { name: group.name })"
          value=""
          @change="changeEvery"
        >
          <option
            value=""
            disabled
          >
            {{ translate('sets.allStatusPh') }}
          </option>
          <option
            v-for="status in RESERVATION_STATUSES"
            :key="status"
            :value="status"
          >
            {{ translate(`reservationStatus.${status}`) }}
          </option>
        </select>
      </div>
    </div>
    <ul class="grid gap-2">
      <ReservedGiftRow
        v-for="gift in gifts"
        :key="gift.id"
        :gift="gift"
        :viewer-share="computeViewerShare(gift)"
        :people-count="countPeople(gift)"
        :is-in-set="true"
        @zoom="emit('zoom', gift)"
        @change-status="status => emit('changeStatus', gift, status)"
      />
    </ul>
  </li>
</template>
