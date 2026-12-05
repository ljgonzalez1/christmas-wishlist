<script setup lang="ts">
import type { AdminGiftRow } from '#shared/contracts/admin-gifts'
import { useGiftListVersion } from '~/composables/gift-dialogs'
import { useI18n } from '~/composables/i18n'
import { useAdminGiftService } from '~/composables/services'
import { loadPageData } from '~/utils/page-data'

/**
 * Every gift (16.6): what each member asked for and the extra gifts each one gives, newest first, with who gives
 * what to whom hidden until the admin taps the eye. A gift asked for opens as a giver or as its owner sees it; as its
 * owner, the admin may edit any field for them (the gift form in admin mode, mounted here).
 */
definePageMeta({ layout: 'admin' })
type SourceFilter = 'all' | 'wish' | 'extra'
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.gifts.title') }))
const adminGiftService = useAdminGiftService()
const { version } = useGiftListVersion()
const search = ref('')
const source = ref<SourceFilter>('all')
const openedGiftId = ref<string | null>(null)
const searchId = useId()
const sourceOptions = computed(() => (['all', 'wish', 'extra'] as const).map(value => ({
  value, label: translate(value === 'all' ? 'admin.gifts.sourceAll' : value === 'wish' ? 'admin.gifts.sourceWish' : 'admin.gifts.sourceExtra'),
})))
const { data: rows } = await useAsyncData('admin-gifts', () => loadPageData(async () => (await adminGiftService.listGifts()).items), {
  default: () => [] as AdminGiftRow[], watch: [version],
})

function matchesSearch(row: AdminGiftRow, text: string): boolean {
  if (!text) return true
  const haystack = [row.name, row.ownerName, row.recipientName ?? '', row.groupName ?? '', ...row.givers.map(giver => giver.name)].join(' ').toLocaleLowerCase()
  return haystack.includes(text)
}

const shownRows = computed(() => {
  const text = search.value.trim().toLocaleLowerCase()
  return rows.value.filter(row => (source.value === 'all' || row.source === source.value) && matchesSearch(row, text))
})
/** 16.14.1: a group of options or a combined gift is one gift; its rows (each option or element) are said apart */
const shownCount = computed(() => {
  const count = new Set(shownRows.value.map(row => row.groupId ?? row.id)).size
  return count === shownRows.value.length
    ? translate('admin.gifts.count', { count })
    : translate('admin.gifts.countElements', { count, elements: shownRows.value.length })
})
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.gifts.title')"
      :lead="translate('admin.gifts.lead')"
    />
    <div class="flex flex-wrap items-end gap-2 sm:gap-3">
      <div class="min-w-48 flex-1">
        <label
          :for="searchId"
          class="label"
          data-no-mark
        >{{ translate('admin.gifts.search') }}</label>
        <input
          :id="searchId"
          v-model="search"
          type="search"
          class="input"
          maxlength="80"
        >
      </div>
      <SegmentedTabs
        v-model="source"
        :options="sourceOptions"
      />
    </div>
    <p class="text-sm text-muted">
      {{ shownCount }}
    </p>
    <ul
      v-if="shownRows.length"
      class="grid gap-2"
    >
      <AdminGiftListItem
        v-for="row in shownRows"
        :key="`${row.source}-${row.id}`"
        :row="row"
        @open="openedGiftId = row.id"
      />
    </ul>
    <p
      v-else
      class="glass-soft p-4 text-center text-muted"
    >
      {{ translate('admin.gifts.empty') }}
    </p>
    <AdminGiftPreviewModal
      :gift-id="openedGiftId"
      @close="openedGiftId = null"
    />
    <GiftFormModal />
  </div>
</template>
