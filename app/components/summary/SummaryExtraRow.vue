<script setup lang="ts">
import type { ExtraGift } from '#shared/contracts/spending'
import { useI18n } from '~/composables/i18n'

/** One extra gift (16.10.0): photo, who it is for, what, the notes, where, its link, price, and edit / delete. */
defineProps<{ extraGift: ExtraGift }>()
const emit = defineEmits<{ edit: [], remove: [] }>()
const { translate, formatMoney } = useI18n()
</script>

<template>
  <tr class="ln-row-photo">
    <td class="ln-cell-photo w-18">
      <div class="size-14 overflow-hidden rounded-xl bg-surface-soft shadow-sm sm:size-16">
        <GiftPhoto
          :url="extraGift.photoUrl"
          :name="extraGift.name"
          decorative
          class="size-full"
        />
      </div>
    </td>
    <td class="ln-cell-wide font-bold">
      {{ extraGift.recipient }}
    </td>
    <td class="min-w-0 md:min-w-36">
      <p class="font-bold [overflow-wrap:anywhere]">
        {{ extraGift.name }}
      </p>
      <div class="mt-0.5 grid gap-0.5 text-sm md:hidden">
        <p class="text-muted">
          {{ translate('extras.colRecipient') }}: {{ extraGift.recipient }}
        </p>
        <p
          v-if="extraGift.notes"
          class="line-clamp-2 text-muted"
        >
          {{ extraGift.notes }}
        </p>
        <p class="flex flex-wrap items-center gap-x-2">
          <span v-if="extraGift.store">{{ extraGift.store }}</span>
          <SummaryShopLink
            v-if="extraGift.url"
            :url="extraGift.url"
            :name="extraGift.name"
          />
          <strong class="tabular-nums">{{ formatMoney(extraGift.price) }}</strong>
        </p>
      </div>
    </td>
    <td class="ln-cell-wide max-w-56 text-sm">
      <span class="line-clamp-2">{{ extraGift.notes || translate('summary.noDetails') }}</span>
    </td>
    <td class="ln-cell-wide text-sm">
      {{ extraGift.store || translate('summary.noDetails') }}
    </td>
    <td class="ln-cell-wide text-sm">
      <SummaryShopLink
        :url="extraGift.url"
        :name="extraGift.name"
      />
    </td>
    <td class="ln-cell-wide ln-cell-end whitespace-nowrap font-semibold tabular-nums">
      {{ formatMoney(extraGift.price) }}
    </td>
    <td class="ln-cell-actions">
      <div class="flex flex-col justify-end gap-1 md:flex-row">
        <SummaryRowButton
          icon="pencil"
          :label="translate('summary.edit', { name: extraGift.name })"
          @click="emit('edit')"
        />
        <SummaryRowButton
          icon="trash"
          :label="translate('summary.remove', { name: extraGift.name })"
          is-danger
          @click="emit('remove')"
        />
      </div>
    </td>
  </tr>
</template>
