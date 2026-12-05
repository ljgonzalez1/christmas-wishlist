<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useGiftGroupDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useSummaryActions } from '~/composables/summary-actions'
import type { WishEntry } from '~/utils/gift-summary'
import { estimateWishEntry } from '~/utils/wish-estimates'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * One entry of "Things I would like" (16.11.0): a wish on its own, or the wishes of one group shown as a group — a
 * heading with its name and kind (one of these options, or a combined gift given whole) over its wishes, in the
 * group's own order. Each one keeps its own buttons; the heading opens the group. 16.11.1: with what the group would
 * cost (one of its options, or the combined gift as chosen), never the sum of every option.
 */
const props = defineProps<{ entry: WishEntry, columnCount: number }>()
const { translate, formatMoneyRange } = useI18n()
const settings = useSiteSettings()
const estimate = computed(() => formatMoneyRange(estimateWishEntry(props.entry, settings.value.amountLimits.maximum)))
const { openGift, editWish, deleteWish } = useSummaryActions()
const { openGiftGroup } = useGiftGroupDialog()
const isSet = computed(() => props.entry.group?.kind === 'set')
const kindLine = computed(() => {
  if (isSet.value) return translate('summary.groupSetLine', { count: props.entry.gifts.length })
  const [firstWish] = props.entry.gifts
  const quantity = firstWish ? firstWish.units.quantity : 1
  return quantity > 1 ? translate('summary.groupOptionsMany', { count: quantity }) : translate('summary.groupOptionsOne')
})

function openGroup(): void {
  if (props.entry.group) openGiftGroup(props.entry.group, props.entry.gifts as Gift[])
}
</script>

<template>
  <tbody :class="entry.group ? 'ln-summary-group' : undefined">
    <tr
      v-if="entry.group"
      class="ln-row-group-head"
    >
      <th
        scope="rowgroup"
        :colspan="columnCount"
      >
        <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            class="text-left font-bold [overflow-wrap:anywhere] hover:underline"
            :aria-label="translate('summary.open', { name: entry.group.name })"
            @click="openGroup"
          >
            {{ entry.group.name }}
          </button>
          <CombinedBadge
            v-if="isSet"
            :text="translate('sets.marker')"
          />
          <span
            v-else
            class="chip"
          >{{ translate('summary.groupOptions') }}</span>
          <span class="text-xs font-semibold text-muted">{{ kindLine }} · {{ estimate }}</span>
        </span>
      </th>
    </tr>
    <SummaryWishRow
      v-for="gift in entry.gifts"
      :key="gift.id"
      :gift="gift"
      :is-in-group="!!entry.group"
      @open="openGift(gift)"
      @edit="editWish(gift)"
      @remove="deleteWish(gift)"
    />
  </tbody>
</template>
