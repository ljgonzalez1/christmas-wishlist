<script setup lang="ts">
import { useGiftExplorer } from '~/composables/gift-explorer'
import { useI18n } from '~/composables/i18n'

/** Browse the whole family's available gifts. */
const { translate } = useI18n()
useHead(() => ({ title: translate('nav.explore') }))
const { filters, categories, otherMembers, availableGifts, claimedGifts, isLoading } = await useGiftExplorer()
</script>

<template>
  <div class="grid gap-3 sm:gap-6">
    <PageHeader
      :title="translate('explore.title')"
      :lead="translate('explore.lead')"
    />
    <GiftFiltersForm
      :filters="filters"
      :members="otherMembers"
      :categories="categories"
    />
    <div
      v-if="isLoading"
      class="grid place-items-center py-10"
    >
      <span class="spinner size-8" />
    </div>
    <GiftGrid
      v-else-if="availableGifts.length"
      :gifts="availableGifts"
      show-owner
    />
    <EmptyState
      v-else
      animation="snowflake"
      :text="translate('explore.empty')"
    />
    <ClaimedGiftsSection
      :gifts="claimedGifts"
      :lead="translate('explore.claimedLead')"
      show-owner
    />
  </div>
</template>
