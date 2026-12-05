<script setup lang="ts">
import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons'
import type { AdminGiftGiver, AdminGiftRow } from '#shared/contracts/admin-gifts'
import { useI18n } from '~/composables/i18n'

/**
 * One gift of anybody in the admin's list (16.6): small photo, name, price, stars and state; who gives it to whom
 * stays hidden until the eye is tapped. A gift asked for opens its preview; an extra gift has no list of its own.
 */
const props = defineProps<{ row: AdminGiftRow }>()
const emit = defineEmits<{ open: [] }>()
const { translate, formatMoney, describeGiftName, describeGiftPrice } = useI18n()
const isRevealed = ref(false)
const secretId = useId()
const isWish = computed(() => props.row.source === 'wish')
const name = computed(() => describeGiftName(props.row))
const price = computed(() => {
  const range = props.row.amountMin !== null && props.row.amountMax !== null ? { min: props.row.amountMin, max: props.row.amountMax } : null
  return describeGiftPrice({ price: props.row.price, money: props.row.kind === 'money' ? range : null, giftCard: props.row.kind === 'giftcard' ? range : null })
})
/** The state at a glance: free, or each reservation stage reached (money: how many contributions) */
const states = computed<string[]>(() => {
  if (!isWish.value) {
    const extraStates: string[] = [translate('admin.gifts.extra'), translate(`extraStatus.${props.row.extraStatus ?? 'idea'}`)]
    return extraStates
  }
  if (!props.row.givers.length) return [translate('admin.gifts.free')]
  if (props.row.kind === 'money') return [translate('admin.gifts.pledges', { count: props.row.givers.length })]
  const stages = new Set(props.row.givers.map(giver => giver.status ?? 'reserved'))
  return [...stages].map(stage => translate(`reservationStatus.${stage}`))
})

function describeGiver(giver: AdminGiftGiver): string {
  const target = props.row.recipientName ?? props.row.ownerName
  const parts = [translate('admin.gifts.giverLine', { giver: giver.name, owner: target })]
  if (props.row.kind === 'item' && isWish.value && giver.quantity > 1) parts.push(translate('admin.gifts.units', { count: giver.quantity }))
  if (giver.amount !== null && props.row.kind !== 'item') parts.push(formatMoney(giver.amount))
  if (giver.status) parts.push(translate(`reservationStatus.${giver.status}`))
  return parts.join(' · ')
}
</script>

<template>
  <li class="glass-soft flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 p-2">
    <component
      :is="isWish ? 'button' : 'span'"
      :type="isWish ? 'button' : undefined"
      class="size-14 shrink-0 overflow-hidden rounded-xl bg-surface-soft sm:size-20"
      :aria-label="isWish ? translate('gift.viewDetails', { name }) : undefined"
      @click="isWish && emit('open')"
    >
      <GiftPhoto
        :url="row.photoUrl"
        :name="name"
        :is-fixed-picture="row.kind !== 'item'"
        decorative
        class="size-full"
      />
    </component>
    <div class="grid min-w-40 flex-1 basis-40 gap-1">
      <p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-bold leading-snug">
        <span class="min-w-0 break-words">{{ name }}</span>
        <StarsBadge
          v-if="row.priority"
          :priority="row.priority"
          size="sm"
        />
        <SecondhandBadge
          v-if="row.secondhandOk"
          size="sm"
        />
      </p>
      <p class="break-words text-sm text-muted">
        {{ price }}<span v-if="isWish"> · {{ translate('admin.gifts.askedBy', { name: row.ownerName }) }}</span><span v-if="row.groupName"> · {{ translate('groups.optionOf', { name: row.groupName }) }}</span>
      </p>
      <p class="flex flex-wrap gap-1">
        <span
          v-for="state in states"
          :key="state"
          class="chip text-xs"
        >{{ state }}</span>
        <span
          v-if="row.received"
          class="chip text-xs"
        >{{ translate('admin.gifts.received') }}</span>
        <span
          v-if="row.withdrawn"
          class="chip text-xs"
        >{{ translate('admin.gifts.withdrawn') }}</span>
        <span
          v-if="row.ownerStatus !== 'active'"
          class="chip border-warn/50 text-xs"
        >{{ translate('admin.gifts.ownerInactive') }}</span>
      </p>
      <div
        v-if="row.givers.length"
        class="flex min-w-0 items-start gap-2 text-sm"
      >
        <button
          type="button"
          class="btn btn-ghost btn-sm size-8 shrink-0 p-0"
          :aria-expanded="isRevealed"
          :aria-controls="secretId"
          :aria-label="isRevealed ? translate('admin.gifts.hideGivers') : translate('admin.gifts.revealGivers')"
          :title="isRevealed ? translate('admin.gifts.hideGivers') : translate('admin.gifts.revealGivers')"
          @click="isRevealed = !isRevealed"
        >
          <FaIcon :icon="isRevealed ? faEyeSlash : faEye" />
        </button>
        <ul
          :id="secretId"
          class="grid min-w-0 gap-0.5 pt-1.5"
        >
          <template v-if="isRevealed">
            <li
              v-for="(giver, index) in row.givers"
              :key="`${giver.publicId ?? giver.name}-${index}`"
              class="break-words"
            >
              {{ describeGiver(giver) }}
            </li>
          </template>
          <li
            v-else
            class="select-none tracking-widest text-muted"
            aria-hidden="true"
          >
            ••••••••
          </li>
        </ul>
      </div>
    </div>
    <button
      v-if="isWish"
      type="button"
      class="btn btn-ghost btn-sm shrink-0"
      @click="emit('open')"
    >
      {{ translate('admin.gifts.open') }}
    </button>
  </li>
</template>
