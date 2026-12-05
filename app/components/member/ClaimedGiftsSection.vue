<script setup lang="ts">
import type { Gift } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { countGiftEntries } from '~/utils/gift-entries'

/**
 * Gifts someone already committed to give, at the bottom of a list. On other people's lists it holds only the
 * viewer's own commitments unless the admin shows everyone's (the owner sees theirs only if the admin allows it).
 */
const props = withDefaults(defineProps<{ gifts: Gift[], lead: string, showOwner?: boolean, isOwnList?: boolean }>(), { showOwner: false, isOwnList: false })
const { translate } = useI18n()
const settings = useSiteSettings()
const isOnlyMine = computed(() => !props.isOwnList && !settings.value.showClaimedSection)
/** 16.14.1: a group of options or a combined gift counts once */
const count = computed(() => countGiftEntries(props.gifts))
</script>

<template>
  <section
    v-if="gifts.length"
    class="grid gap-2 sm:gap-3"
  >
    <PageHeader
      :title="isOnlyMine ? translate('profile.givingTitle', { count }) : translate('profile.claimedTitle', { count })"
      :lead="isOnlyMine ? translate('profile.givingLead') : lead"
    />
    <GiftGrid
      :gifts="gifts"
      :show-owner="showOwner"
    />
  </section>
</template>
