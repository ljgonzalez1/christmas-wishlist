<script setup lang="ts">
import type { ExtraGift } from '#shared/contracts/spending'
import { EXTRA_GIFT_STATUSES, type ExtraGiftStatus } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/** One gift for someone outside the app, with its stage, edit and delete. */
defineProps<{ extraGift: ExtraGift }>()
const emit = defineEmits<{ edit: [], remove: [], changeStatus: [status: ExtraGiftStatus] }>()
const { translate, formatMoney } = useI18n()

function emitStatusChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const status = EXTRA_GIFT_STATUSES.find(candidate => candidate === value)
  if (status) emit('changeStatus', status)
}
</script>

<template>
  <li class="glass-soft grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2.5 p-2.5 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-3 sm:p-3">
    <div class="size-14 overflow-hidden rounded-xl bg-surface-soft sm:size-18">
      <GiftPhoto
        :url="extraGift.photoUrl"
        :name="extraGift.name"
        decorative
        class="size-full"
      />
    </div>
    <div class="min-w-0">
      <p class="font-bold">
        {{ extraGift.name }}
      </p>
      <p class="text-sm text-muted">
        {{ translate('extras.colRecipient') }}: {{ extraGift.recipient }} · {{ formatMoney(extraGift.price) }}
      </p>
      <p
        v-if="extraGift.store || extraGift.url"
        class="truncate text-sm"
      >
        <span v-if="extraGift.store">{{ extraGift.store }}</span>
        <a
          v-if="extraGift.url"
          :href="extraGift.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="link ml-1"
        >{{ translate('extras.linkLabel') }}</a>
      </p>
    </div>
    <div class="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-span-1 sm:gap-2">
      <select
        class="input min-h-10 w-auto py-1.5 text-sm"
        :value="extraGift.status"
        :aria-label="translate('reservations.statusOf', { name: extraGift.name })"
        @change="emitStatusChange"
      >
        <option
          v-for="status in EXTRA_GIFT_STATUSES"
          :key="status"
          :value="status"
        >
          {{ translate(`extraStatus.${status}`) }}
        </option>
      </select>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="emit('edit')"
      >
        {{ translate('common.edit') }}
      </button>
      <button
        type="button"
        class="btn btn-danger btn-sm"
        @click="emit('remove')"
      >
        {{ translate('common.delete') }}
      </button>
    </div>
  </li>
</template>
