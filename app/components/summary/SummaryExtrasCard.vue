<script setup lang="ts">
import type { ExtraGift } from '#shared/contracts/spending'
import { useI18n } from '~/composables/i18n'
import { useSummaryExtras } from '~/composables/summary-extras'
import type { SummaryColumn } from '~/utils/gift-summary'

/** "Extra gifts" (16.10.0): gifts for people outside the lists, private to the member; they count in the budget. */
const props = defineProps<{ extras: ExtraGift[] }>()
const emit = defineEmits<{ changed: [] }>()
const { translate, formatMoney } = useI18n()
const { editor, openExtraGiftEditor, closeExtraGiftEditor, reloadAfterChange, deleteExtraGift } = useSummaryExtras(async () => emit('changed'))
const columns = computed<SummaryColumn[]>(() => [
  { key: 'photo', label: translate('summary.colPhoto') },
  { key: 'recipient', label: translate('summary.colRecipient') },
  { key: 'name', label: translate('summary.colName') },
  { key: 'description', label: translate('summary.colDescription') },
  { key: 'place', label: translate('summary.colPlace') },
  { key: 'link', label: translate('summary.colLink') },
  { key: 'price', label: translate('summary.colPrice'), isEnd: true },
  { key: 'actions', label: translate('summary.colActions') },
])
const total = computed(() => translate('summary.extrasTotal', { total: formatMoney(props.extras.reduce((sum, extra) => sum + extra.price, 0)) }))
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('summary.extrasTitle')"
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <h2 class="section-title min-w-0">
        {{ translate('summary.extrasTitle') }}
      </h2>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        @click="openExtraGiftEditor(null)"
      >
        {{ translate('summary.extrasAdd') }}
      </button>
    </div>
    <template v-if="extras.length">
      <SummaryTable
        :caption="translate('summary.extrasTitle')"
        :columns="columns"
      >
        <SummaryExtraRow
          v-for="extraGift in extras"
          :key="extraGift.id"
          :extra-gift="extraGift"
          @edit="openExtraGiftEditor(extraGift)"
          @remove="deleteExtraGift(extraGift)"
        />
      </SummaryTable>
      <p class="text-right text-sm text-muted">
        {{ total }}
      </p>
    </template>
    <EmptyState
      v-else
      animation="snowflake"
      :text="translate('summary.extrasEmpty')"
    />
    <ExtraGiftModal
      :open="editor.isOpen"
      :extra-gift="editor.extraGift"
      @close="closeExtraGiftEditor"
      @saved="reloadAfterChange"
    />
  </section>
</template>
