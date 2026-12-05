<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'
import { describeGiftDetails } from '~/utils/gift-summary'

/**
 * One wish of the member's own list (16.10.0): photo, name (with its group or combined gift and units), the size or
 * model and notes, where to buy it, its link and price, and edit / delete. Never whether somebody gives it.
 * 16.11.0: its stars; inside a group's heading (SummaryWishGroup) it does not repeat the group's name.
 */
const props = withDefaults(defineProps<{ gift: Gift, isInGroup?: boolean }>(), { isInGroup: false })
const emit = defineEmits<{ open: [], edit: [], remove: [] }>()
const { translate, describeGiftName, describeGiftPrice } = useI18n()
const name = computed(() => describeGiftName(props.gift))
const details = computed(() => describeGiftDetails(props.gift))
// An option's units are its group's: under the group's heading they are already said once
const showsUnits = computed(() => props.gift.units.quantity > 1 && !(props.isInGroup && props.gift.group?.kind === 'options'))
</script>

<template>
  <tr
    class="ln-row-photo"
    :class="{ 'ln-row-in-group': isInGroup }"
  >
    <td class="ln-cell-photo w-18">
      <button
        type="button"
        class="block size-14 overflow-hidden rounded-xl bg-surface-soft shadow-sm sm:size-16"
        :aria-label="translate('summary.open', { name })"
        @click="emit('open')"
      >
        <GiftPhoto
          :url="gift.photoUrl"
          :is-fixed-picture="gift.kind !== 'item'"
          :name="name"
          decorative
          class="size-full"
        />
      </button>
    </td>
    <td class="min-w-0 md:min-w-40">
      <button
        type="button"
        class="text-left font-bold [overflow-wrap:anywhere] hover:underline"
        @click="emit('open')"
      >
        {{ name }}
      </button>
      <div class="mt-0.5 flex flex-wrap items-center gap-1">
        <OptionBadges
          :priority="gift.priority"
          :secondhand-ok="gift.secondhandOk"
        />
        <CombinedBadge
          v-if="gift.group?.kind === 'set' && !isInGroup"
          :text="gift.group.name"
        />
        <span
          v-else-if="gift.group && !isInGroup"
          class="chip"
        >{{ translate('summary.optionOf', { name: gift.group.name }) }}</span>
        <span
          v-if="showsUnits"
          class="chip"
        >×{{ gift.units.quantity }}</span>
      </div>
      <div class="mt-0.5 grid gap-0.5 text-sm md:hidden">
        <p
          v-if="details"
          class="line-clamp-2 text-muted"
        >
          {{ details }}
        </p>
        <p class="flex flex-wrap items-center gap-x-2">
          <span v-if="gift.store">{{ gift.store }}</span>
          <SummaryShopLink
            v-if="gift.url"
            :url="gift.url"
            :name="name"
          />
          <strong>{{ describeGiftPrice(gift) }}</strong>
        </p>
      </div>
    </td>
    <td class="ln-cell-wide max-w-64 text-sm">
      <span class="line-clamp-2">{{ details || translate('summary.noDetails') }}</span>
    </td>
    <td class="ln-cell-wide text-sm">
      {{ gift.store || translate('summary.noDetails') }}
    </td>
    <td class="ln-cell-wide text-sm">
      <SummaryShopLink
        :url="gift.url"
        :name="name"
      />
    </td>
    <td class="ln-cell-wide ln-cell-end whitespace-nowrap font-semibold tabular-nums">
      {{ describeGiftPrice(gift) }}
    </td>
    <td class="ln-cell-actions">
      <div class="flex flex-col justify-end gap-1 md:flex-row">
        <SummaryRowButton
          icon="pencil"
          :label="translate('summary.edit', { name })"
          @click="emit('edit')"
        />
        <SummaryRowButton
          icon="trash"
          :label="translate('summary.remove', { name })"
          is-danger
          @click="emit('remove')"
        />
      </div>
    </td>
  </tr>
</template>
