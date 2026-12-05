<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'

/** Someone else's list: what is still free, then what is already claimed (theirs to never see). */
defineProps<{ ownerName: string, availableGifts: Gift[], claimedGifts: Gift[] }>()
const { translate } = useI18n()
</script>

<template>
  <PageHeader
    :title="translate('profile.availableTitle')"
    :lead="translate('profile.availableLead')"
  />
  <GiftGrid
    v-if="availableGifts.length"
    :gifts="availableGifts"
  />
  <EmptyState
    v-else
    :text="translate('profile.noneAvailable')"
  />
  <ClaimedGiftsSection
    :gifts="claimedGifts"
    :lead="translate('profile.claimedLeadOther', { name: ownerName })"
  />
</template>
