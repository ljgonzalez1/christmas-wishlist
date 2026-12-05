<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { countGiftEntries } from '~/utils/gift-entries'

/**
 * One's own list: wishes and already received gifts, in two tabs. Claimed wishes are only known (and listed apart)
 * when the admin lets owners see claims.
 */
type OwnListTab = 'wished' | 'received'
const props = defineProps<{ openGifts: Gift[], claimedGifts: Gift[], receivedGifts: Gift[], wishedTotal: number }>()
const { translate, formatMoney } = useI18n()
const { openGiftCreation } = useGiftEditorDialog()
const activeTab = ref<OwnListTab>('wished')
const shownGifts = computed(() => (activeTab.value === 'wished' ? props.openGifts : props.receivedGifts))
const tabOptions = computed(() => [
  // 16.14.1: a group of options or a combined gift is one gift, wherever its options are
  { value: 'wished' as const, label: translate('profile.wishes', { count: countGiftEntries([...props.openGifts, ...props.claimedGifts]) }) },
  { value: 'received' as const, label: translate('profile.receivedTab', { count: countGiftEntries(props.receivedGifts) }) },
])
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
    <SegmentedTabs
      v-model="activeTab"
      :options="tabOptions"
    />
    <p class="text-sm text-muted">
      {{ translate('profile.noGuarantee', { total: formatMoney(wishedTotal) }) }}
    </p>
  </div>
  <GiftGrid
    v-if="shownGifts.length"
    :gifts="shownGifts"
  />
  <EmptyState
    v-else-if="activeTab === 'received' || !claimedGifts.length"
    animation="snowflake"
    :text="activeTab === 'wished' ? translate('profile.emptyWishes') : translate('profile.emptyReceived')"
  >
    <button
      v-if="activeTab === 'wished'"
      type="button"
      class="btn btn-primary"
      @click="openGiftCreation()"
    >
      {{ translate('profile.firstGift') }}
    </button>
  </EmptyState>
  <ClaimedGiftsSection
    v-if="activeTab === 'wished'"
    :gifts="claimedGifts"
    :lead="translate('profile.claimedLeadOwn')"
    is-own-list
  />
</template>
