<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { buildMemberPath } from '#shared/constants/routes'
import { useCategories } from '~/composables/categories'
import { useGiftDetailDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { readLinkHost } from '~/utils/link-host'

/**
 * A gift card. For its owner: received, and — only when the admin allows it — covered or free and who gives it.
 * For everybody else: free, claimed by them / shared with them, claimed by someone (no name) or withdrawn.
 */
const props = withDefaults(defineProps<{ gift: Gift, showOwner?: boolean }>(), { showOwner: false })
const { translate, formatMoney, describeGiftName, describeGiftPrice } = useI18n()
const { openGiftDetail } = useGiftDetailDialog()
const session = useSessionState()
const { describeCategory } = useCategories()
const isOwner = computed(() => props.gift.ownerId === session.value.user?.id)
const linkHost = computed(() => readLinkHost(props.gift.url))
/** The other place to find it, by its shop or its link's site */
const altPlace = computed(() => props.gift.altStore || readLinkHost(props.gift.altUrl))
const categoryLabel = computed(() => describeCategory(props.gift.categoryId))
const acceptedSharers = computed(() => props.gift.reservation?.participants.filter(participant => participant.status === 'accepted') ?? [])
const unitsTitle = computed(() => {
  const { quantity, free } = props.gift.units
  return free === null ? translate('gift.units', { count: quantity }) : translate('gift.unitsFree', { free, count: quantity })
})
</script>

<template>
  <article
    class="glass group flex min-w-0 flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-xl"
    :class="{ 'opacity-75': gift.received }"
  >
    <button
      type="button"
      class="relative block aspect-[4/3] w-full overflow-hidden bg-surface-soft"
      :aria-label="translate('gift.viewDetails', { name: describeGiftName(gift) })"
      @click="openGiftDetail(gift.id, gift)"
    >
      <GiftPhoto
        :url="gift.photoUrl"
        :is-fixed-picture="gift.kind !== 'item'"
        :name="describeGiftName(gift)"
        class="size-full transition duration-500 group-hover:scale-[1.03]"
      />
      <StarsBadge
        :priority="gift.priority"
        class="absolute left-2 top-2"
      />
      <SecondhandBadge
        v-if="gift.secondhandOk && gift.kind === 'item'"
        class="absolute right-2 top-2"
      />
      <span
        v-if="gift.photos.length > 1"
        class="ln-badge ln-badge-count absolute bottom-2 right-2"
      >{{ translate('gift.photoCount', { count: gift.photos.length }) }}</span>
    </button>
    <div class="flex min-w-0 flex-1 flex-col gap-1 p-2.5 sm:gap-1.5 sm:p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-base font-extrabold sm:text-lg">{{ describeGiftPrice(gift) }}</span>
        <span
          v-if="gift.salePrice"
          class="chip border-ok/40 font-bold text-ok"
        >🏷 {{ translate('gift.salePriceShort', { price: formatMoney(gift.salePrice) }) }}</span>
        <span
          v-if="gift.money && !isOwner && gift.group?.kind !== 'set'"
          class="chip border-gold-400 bg-gold-300/20 font-bold"
          :title="translate('giftDetail.moneyShared')"
        >{{ translate('gift.moneyShort') }}<span class="sr-only">: {{ translate('giftDetail.moneyShared') }}</span></span>
        <span
          v-else-if="gift.giftCard"
          class="chip border-berry-400/50 font-bold"
        >{{ translate('gift.giftcardShort') }}</span>
        <span
          v-else-if="gift.units.quantity > 1"
          class="chip font-bold"
          :title="unitsTitle"
        >{{ translate('gift.units', { count: gift.units.quantity }) }}<span class="sr-only">: {{ unitsTitle }}</span></span>
        <span
          v-if="categoryLabel"
          class="chip"
        >{{ categoryLabel }}</span>
      </div>
      <h3 class="text-sm font-bold leading-snug sm:text-base">
        <button
          type="button"
          class="line-clamp-2 text-left hover:underline"
          @click="openGiftDetail(gift.id, gift)"
        >
          {{ describeGiftName(gift) }}
        </button>
      </h3>
      <p
        v-if="showOwner && !isOwner"
        class="text-sm text-muted"
      >
        {{ translate('gift.forPerson', { name: '' }) }}<NuxtLink
          :to="buildMemberPath(gift.ownerPublicId)"
          class="link"
        >{{ gift.ownerName }}</NuxtLink>
      </p>
      <p
        v-if="gift.store || linkHost || altPlace"
        class="truncate text-sm text-muted"
      >
        <span v-if="gift.store">{{ translate('gift.store', { store: gift.store }) }}</span>
        <span v-if="gift.store && linkHost"> · </span>
        <span v-if="linkHost">{{ translate('gift.link', { host: linkHost }) }}</span>
        <span v-if="altPlace">{{ gift.store || linkHost ? ' · ' : '' }}{{ translate('gift.alsoAt', { place: altPlace }) }}</span>
      </p>
      <div class="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-1.5 sm:gap-2 sm:pt-2">
        <template v-if="isOwner">
          <span
            v-if="gift.received"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.received') }}</span>
          <span
            v-else-if="gift.revealedGivers.length"
            class="chip border-berry-400/50 text-primary"
          >❤ {{ translate('reveal.ownerSeesShort', { names: gift.revealedGivers.join(', ') }) }}</span>
          <span
            v-else-if="gift.isClaimed === true"
            class="chip border-gold-400 text-warn"
            :title="translate('gift.lockedTitle')"
          >{{ translate('gift.locked') }}</span>
          <span
            v-else-if="gift.isClaimed === false"
            class="chip"
          >{{ translate('gift.available') }}</span>
        </template>
        <template v-else>
          <span
            v-if="gift.isWithdrawn"
            class="chip border-bad/40 text-bad"
            :title="translate('gift.withdrawnTitle')"
          >{{ translate('gift.withdrawn') }}</span>
          <span
            v-if="gift.money?.myPledge"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.myPledge', { amount: formatMoney(gift.money.myPledge.amount) }) }}</span>
          <span
            v-else-if="gift.money?.otherPledges"
            class="chip border-gold-400 text-warn"
          >{{ translate('gift.othersPledge', { count: gift.money.otherPledges }) }}</span>
          <span
            v-else-if="gift.reservation?.reservedByMe && gift.reservation.amount !== null"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.cardAmount', { amount: formatMoney(gift.reservation.amount) }) }}</span>
          <span
            v-else-if="gift.reservation?.reservedByMe && gift.units.quantity > 1"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.unitsHeld', { count: gift.reservation.quantity, total: gift.units.quantity }) }}</span>
          <span
            v-else-if="gift.reservation?.reservedByMe"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.reservedByYou') }}</span>
          <span
            v-else-if="gift.reservation"
            class="chip border-ok/40 text-ok"
          >{{ translate('gift.sharedWith', { name: gift.reservation.reserverName }) }}</span>
          <span
            v-else-if="gift.isClaimed"
            class="chip border-gold-400 text-warn"
          >{{ translate('gift.claimed') }}</span>
          <span
            v-else-if="gift.units.quantity > 1 && gift.units.free !== null && gift.units.free < gift.units.quantity"
            class="chip"
          >{{ translate('gift.unitsFree', { free: gift.units.free, count: gift.units.quantity }) }}</span>
          <span
            v-else
            class="chip"
          >{{ translate('gift.available') }}</span>
          <span
            v-if="acceptedSharers.length"
            class="chip"
          >{{ translate('split.people', { count: acceptedSharers.length + 1 }) }}</span>
        </template>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="openGiftDetail(gift.id, gift)"
        >
          {{ translate('common.view') }}
        </button>
      </div>
    </div>
  </article>
</template>
