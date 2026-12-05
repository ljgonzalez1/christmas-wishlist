<script setup lang="ts">
import type { Gift, GiftGroupRef } from '#shared/contracts/gift'
import { buildMemberPath } from '#shared/constants/routes'
import { useGiftGroupDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { describePriceSpan } from '~/utils/gift-entries'
import { buildSetParts, describeSetPriceSpan } from '~/utils/gift-sets'
import { useSetProgress } from '~/composables/set-progress'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * A group of options ("alternatives") in one card: the options' photos small inside the photo box, the group's
 * name, and what is asked — one of them, or the group's quantity among them. Opening it shows every option.
 * A set (16.8.0) shows the same way what it costs whole (cheapest to dearest choice) and that it is given whole, with
 * the "combined gift" marker (16.9.0) and, for its giver, how far the purchase got.
 */
const props = withDefaults(defineProps<{ group: GiftGroupRef, options: Gift[], showOwner?: boolean }>(), { showOwner: false })
const { translate, formatMoney, describeGiftName } = useI18n()
const { openGiftGroup } = useGiftGroupDialog()
const session = useSessionState()
const { describeSetProgress } = useSetProgress()
const MOSAIC_SIZE = 4
const first = computed(() => props.options[0]!)
const isOwner = computed(() => first.value.ownerId === session.value.user?.id)
const mosaic = computed(() => props.options.slice(0, MOSAIC_SIZE))
const extraCount = computed(() => Math.max(0, props.options.length - MOSAIC_SIZE))
const units = computed(() => first.value.units)
/** The stars of the most wanted option; second-hand when any option may be */
const topPriority = computed(() => Math.max(...props.options.map(option => option.priority)))
const isSecondhandOk = computed(() => props.options.some(option => option.secondhandOk))
const isSet = computed(() => props.group.kind === 'set')
const settings = useSiteSettings()
const span = computed(() => (isSet.value ? describeSetPriceSpan(buildSetParts(props.options), settings.value.amountLimits.maximum) : describePriceSpan(props.options)))
const priceLine = computed(() => {
  if (!span.value) return translate('gift.noPrice')
  if (span.value.min === span.value.max) return formatMoney(span.value.min)
  return translate('giftDetail.moneyRange', { min: formatMoney(span.value.min), max: formatMoney(span.value.max) })
})
const askLine = computed(() => {
  if (isSet.value) return units.value.quantity > 1 ? translate('sets.askMany', { count: units.value.quantity }) : translate('sets.askOne')
  return units.value.quantity > 1 ? translate('groups.askMany', { count: units.value.quantity }) : translate('groups.askOne')
})
const statusLine = computed(() => {
  if (isOwner.value) return null
  if (units.value.held > 0 && isSet.value) return describeSetProgress(props.options) ?? translate('sets.youGiveShort', { count: units.value.held })
  if (units.value.held > 0) return translate('groups.youGive', { count: units.value.held })
  if (units.value.free === 0) return translate('gift.claimed')
  if (units.value.free !== null && units.value.free < units.value.quantity) return translate('gift.unitsFree', { free: units.value.free, count: units.value.quantity })
  return translate('gift.available')
})

function openGroup(): void {
  openGiftGroup(props.group, props.options)
}
</script>

<template>
  <article class="glass group flex min-w-0 flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-xl">
    <button
      type="button"
      class="relative grid aspect-[4/3] w-full grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden bg-surface-soft p-0.5"
      :aria-label="translate('groups.open', { name: group.name, count: options.length })"
      @click="openGroup"
    >
      <span
        v-for="(option, index) in mosaic"
        :key="option.id"
        class="relative overflow-hidden rounded-md bg-surface"
        :class="{ 'col-span-2': mosaic.length === 1 || (mosaic.length === 3 && index === 0), 'row-span-2': mosaic.length <= 2 }"
      >
        <GiftPhoto
          :url="option.photoUrl"
          :name="describeGiftName(option)"
          decorative
          class="size-full"
        />
        <span
          v-if="index === mosaic.length - 1 && extraCount > 0"
          class="absolute inset-0 grid place-items-center bg-night/55 text-lg font-extrabold text-white"
          aria-hidden="true"
        >+{{ extraCount }}</span>
      </span>
      <span class="absolute left-2 right-11 top-2 flex flex-wrap items-center gap-1">
        <StarsBadge :priority="topPriority" />
        <CombinedBadge
          v-if="isSet"
          :text="translate('sets.chipShort', { count: options.length })"
          :full-text="translate('sets.chip', { count: options.length })"
        />
        <span
          v-else
          class="ln-badge ln-badge-count"
        >{{ translate('groups.chip', { count: options.length }) }}</span>
      </span>
      <SecondhandBadge
        v-if="isSecondhandOk"
        class="absolute right-2 top-2"
      />
    </button>
    <div class="flex min-w-0 flex-1 flex-col gap-1 p-2.5 sm:gap-1.5 sm:p-4">
      <span class="text-base font-extrabold sm:text-lg">{{ priceLine }}</span>
      <h3 class="text-sm font-bold leading-snug sm:text-base">
        <button
          type="button"
          class="line-clamp-2 text-left hover:underline"
          @click="openGroup"
        >
          {{ group.name }}
        </button>
      </h3>
      <p class="text-sm text-muted">
        {{ askLine }}
      </p>
      <p
        v-if="showOwner && !isOwner"
        class="text-sm text-muted"
      >
        {{ translate('gift.forPerson', { name: '' }) }}<NuxtLink
          :to="buildMemberPath(first.ownerPublicId)"
          class="link"
        >{{ first.ownerName }}</NuxtLink>
      </p>
      <div class="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-1.5 sm:gap-2 sm:pt-2">
        <span
          v-if="statusLine"
          class="chip"
          :class="{ 'border-ok/40 text-ok': units.held > 0 }"
        >{{ statusLine }}</span>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="openGroup"
        >
          {{ isOwner || units.free === 0 ? translate('common.view') : translate('groups.choose') }}
        </button>
      </div>
    </div>
  </article>
</template>
