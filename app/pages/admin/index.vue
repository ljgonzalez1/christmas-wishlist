<script setup lang="ts">
import type { AdminStats } from '#shared/contracts/admin'
import { PAGE_PATHS } from '#shared/constants/routes'
import { useI18n } from '~/composables/i18n'
import { useAdminSiteService } from '~/composables/services'
import { loadPageData } from '~/utils/page-data'
import { formatByteSize } from '~/utils/quantity-format'

/** Overview: aggregate figures only (the admin sees nobody's lists or reservations). */
definePageMeta({ layout: 'admin' })

interface StatTile {
  label: string
  value: string
  to: string | null
  isHighlighted: boolean
}

const { translate, formatMoney, localeProfile } = useI18n()
useHead(() => ({ title: translate('admin.nav.dashboard') }))
const siteService = useAdminSiteService()
const { data: stats } = await useAsyncData('admin-stats', () => loadPageData(() => siteService.fetchStats()))

function buildTiles(current: AdminStats): StatTile[] {
  const reservedPercent = current.gifts.total ? Math.round((current.gifts.reserved / current.gifts.total) * 100) : 0
  const buildUsersPath = (status: string) => `${PAGE_PATHS.adminUsers}?status=${status}`
  return [
    { label: translate('admin.stats.pending'), value: String(current.users.pending), to: buildUsersPath('pending'), isHighlighted: current.users.pending > 0 },
    { label: translate('admin.stats.active'), value: String(current.users.active), to: buildUsersPath('active'), isHighlighted: false },
    { label: translate('admin.stats.blocked'), value: String(current.users.blocked), to: buildUsersPath('blocked'), isHighlighted: false },
    { label: translate('admin.stats.gifts'), value: String(current.gifts.total), to: null, isHighlighted: false },
    { label: translate('admin.stats.reservedPct'), value: `${reservedPercent}%`, to: null, isHighlighted: false },
    { label: translate('admin.stats.value'), value: formatMoney(current.gifts.totalValue), to: null, isHighlighted: false },
    { label: translate('admin.stats.splits'), value: String(current.splits), to: null, isHighlighted: false },
    { label: translate('admin.stats.mailFailed'), value: String(current.mailFailedLast7Days), to: `${PAGE_PATHS.adminActivity}?tab=mail`, isHighlighted: current.mailFailedLast7Days > 0 },
    { label: translate('admin.stats.storage'), value: formatByteSize(current.imageBytes, localeProfile.value.decimalSeparator), to: null, isHighlighted: false },
  ]
}

const tiles = computed(() => (stats.value ? buildTiles(stats.value) : []))
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.panel')"
      :lead="translate('admin.stats.privacy')"
    />
    <ul class="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] sm:gap-3">
      <li
        v-for="tile in tiles"
        :key="tile.label"
      >
        <NuxtLink
          v-if="tile.to"
          :to="tile.to"
          class="glass block h-full p-3 transition hover:-translate-y-0.5 sm:p-4"
          :class="tile.isHighlighted ? 'ring-2 ring-gold-400' : ''"
        >
          <span class="block text-sm font-semibold text-muted">{{ tile.label }}</span>
          <span class="mt-1 block text-xl font-extrabold sm:text-2xl">{{ tile.value }}</span>
        </NuxtLink>
        <div
          v-else
          class="glass block h-full p-3 sm:p-4"
        >
          <span class="block text-sm font-semibold text-muted">{{ tile.label }}</span>
          <span class="mt-1 block text-xl font-extrabold sm:text-2xl">{{ tile.value }}</span>
        </div>
      </li>
    </ul>
  </div>
</template>
