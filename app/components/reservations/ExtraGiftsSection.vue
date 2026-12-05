<script setup lang="ts">
import { refreshBudgetStatus } from '~/composables/budget-status'
import { useExtraGiftList } from '~/composables/extra-gift-list'
import { useI18n } from '~/composables/i18n'

/** Gifts for people outside the app (private to the member; they count in the budget). */
const emit = defineEmits<{ changed: [] }>()
const { translate, formatMoney } = useI18n()
const { extraGifts, extraGiftsTotal, editor, refreshExtraGifts, openExtraGiftEditor, closeExtraGiftEditor, changeExtraGiftStatus, deleteExtraGift } = await useExtraGiftList()

async function reloadAfterChange(): Promise<void> {
  await refreshExtraGifts()
  emit('changed')
  void refreshBudgetStatus()
}

function announceRemoval(): void {
  emit('changed')
  void refreshBudgetStatus()
}
</script>

<template>
  <section
    class="card grid gap-3 sm:gap-4"
    :aria-label="translate('extras.title')"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0">
        <h2 class="section-title">
          {{ translate('extras.title') }}
        </h2>
        <p class="text-sm text-muted">
          {{ translate('extras.lead', { total: formatMoney(extraGiftsTotal) }) }}
        </p>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        @click="openExtraGiftEditor(null)"
      >
        {{ translate('extras.add') }}
      </button>
    </div>
    <ul
      v-if="extraGifts.length"
      class="grid gap-2 sm:gap-3"
    >
      <ExtraGiftRow
        v-for="extraGift in extraGifts"
        :key="extraGift.id"
        :extra-gift="extraGift"
        @edit="openExtraGiftEditor(extraGift)"
        @remove="deleteExtraGift(extraGift).then(announceRemoval)"
        @change-status="status => changeExtraGiftStatus(extraGift, status)"
      />
    </ul>
    <EmptyState
      v-else
      :text="translate('extras.empty')"
    />
    <ExtraGiftModal
      :open="editor.isOpen"
      :extra-gift="editor.extraGift"
      @close="closeExtraGiftEditor"
      @saved="reloadAfterChange"
    />
  </section>
</template>
