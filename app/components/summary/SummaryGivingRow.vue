<script setup lang="ts">
import { buildMemberPath } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useSetProgress } from '~/composables/set-progress'
import type { GivingRow } from '~/utils/gift-summary'

/**
 * One gift the member is going to give (16.10.0; 16.11.0: with its photo, its stars and how many): what it is (a
 * combined gift as one row with its elements), for whom, how far its purchase got, how many, what counts in their
 * budget, and how to stop giving it — or, for a share in someone else's gift, a button to its details.
 */
const props = defineProps<{ row: GivingRow }>()
const emit = defineEmits<{ open: [], release: [] }>()
const { translate, formatMoney, describeGiftName } = useI18n()
const { describeSetProgress } = useSetProgress()
const first = computed(() => props.row.gifts[0]!)
const pictured = computed(() => props.row.gifts.find(gift => gift.photoUrl) ?? first.value)
const name = computed(() => props.row.group?.name ?? describeGiftName(first.value))
const elements = computed(() => (props.row.group ? props.row.gifts.map(gift => describeGiftName(gift)).join(' · ') : ''))
const stage = computed(() => {
  if (props.row.group) return describeSetProgress(props.row.gifts) ?? translate('summary.noDetails')
  if (first.value.money) return translate('summary.pledge')
  return props.row.status ? translate(`reservationStatus.${props.row.status}`) : translate('summary.noDetails')
})
// Units, or whole combined gifts (the row already says it is one)
const quantity = computed(() => (props.row.quantity === null ? translate('summary.noDetails') : `×${props.row.quantity}`))
</script>

<template>
  <tr class="ln-row-photo">
    <td class="ln-cell-photo w-18">
      <button
        type="button"
        class="block size-14 overflow-hidden rounded-xl bg-surface-soft shadow-sm sm:size-16"
        :aria-label="translate('summary.open', { name })"
        @click="emit('open')"
      >
        <GiftPhoto
          :url="pictured.photoUrl"
          :is-fixed-picture="pictured.kind !== 'item'"
          :name="name"
          decorative
          class="size-full"
        />
      </button>
    </td>
    <td class="min-w-0 md:min-w-44">
      <button
        type="button"
        class="text-left font-bold [overflow-wrap:anywhere] hover:underline"
        @click="emit('open')"
      >
        {{ name }}
      </button>
      <div class="mt-0.5 flex flex-wrap items-center gap-1">
        <OptionBadges
          :priority="row.priority"
          :secondhand-ok="false"
        />
        <CombinedBadge
          v-if="row.group"
          :text="translate('sets.marker')"
        />
        <span
          v-else-if="first.group"
          class="chip"
        >{{ translate('summary.optionOf', { name: first.group.name }) }}</span>
        <span
          v-if="row.isShared"
          class="chip"
          :title="translate('summary.sharedNote')"
        >{{ translate('summary.shared') }}</span>
      </div>
      <p
        v-if="elements"
        class="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]"
      >
        {{ elements }}
      </p>
      <div class="mt-0.5 grid gap-0.5 text-sm md:hidden">
        <p>
          {{ translate('summary.forOwner') }}
          <NuxtLink
            :to="buildMemberPath(row.ownerPublicId)"
            class="font-semibold hover:underline"
          >{{ row.ownerName }}</NuxtLink>
        </p>
        <p class="flex flex-wrap items-center gap-x-2">
          <span class="chip">{{ stage }}</span>
          <span
            v-if="row.quantity !== null"
            class="tabular-nums"
          >{{ quantity }}</span>
          <strong class="tabular-nums">{{ formatMoney(row.share) }}</strong>
        </p>
      </div>
    </td>
    <td class="ln-cell-wide font-semibold">
      <NuxtLink
        :to="buildMemberPath(row.ownerPublicId)"
        class="hover:underline"
      >
        {{ row.ownerName }}
      </NuxtLink>
    </td>
    <td class="ln-cell-wide text-sm">
      <span class="chip">{{ stage }}</span>
    </td>
    <td class="ln-cell-wide ln-cell-end whitespace-nowrap tabular-nums">
      {{ quantity }}
    </td>
    <td class="ln-cell-wide ln-cell-end whitespace-nowrap tabular-nums">
      <span class="font-semibold">{{ formatMoney(row.share) }}</span>
      <span
        v-if="row.isShared"
        class="block text-xs text-muted"
      >{{ translate('summary.shareOf', { total: formatMoney(row.total) }) }}</span>
    </td>
    <td class="ln-cell-actions">
      <div class="flex justify-end">
        <SummaryRowButton
          v-if="row.release"
          icon="trash"
          :label="translate('summary.release', { name })"
          is-danger
          @click="emit('release')"
        />
        <SummaryRowButton
          v-else
          icon="pencil"
          :label="translate('summary.manage', { name })"
          @click="emit('open')"
        />
      </div>
    </td>
  </tr>
</template>
