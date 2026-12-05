<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useAdminMailService, useAdminSiteService } from '~/composables/services'
import { loadPageData } from '~/utils/page-data'

/** Audit (who did what, acting as someone included), who gives whose money or gift card, and the e-mail log. */
definePageMeta({ layout: 'admin' })
type ActivityTab = 'audit' | 'money' | 'mail'
const TABS: ActivityTab[] = ['audit', 'money', 'mail']
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.activity.title') }))
const siteService = useAdminSiteService()
const mailService = useAdminMailService()
const requestedTab = useRoute().query.tab
const activeTab = ref<ActivityTab>(TABS.find(tab => tab === requestedTab) ?? 'audit')
const tabOptions = computed(() => TABS.map(tab => ({ value: tab, label: translate(`admin.activity.${tab}`) })))
const { data: auditEntries } = await useAsyncData('admin-audit', () => loadPageData(async () => (await siteService.listAuditEntries()).items), { default: () => [] })
const { data: moneyRows } = await useAsyncData('admin-money', () => loadPageData(async () => (await siteService.listMoneyGiving()).items), { default: () => [] })
const { data: mailEntries } = await useAsyncData('admin-mail-log', () => loadPageData(async () => (await mailService.listMailLog()).items), { default: () => [] })
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader :title="translate('admin.activity.title')" />
    <SegmentedTabs
      v-model="activeTab"
      :options="tabOptions"
    />
    <AuditLogList
      v-if="activeTab === 'audit'"
      :entries="auditEntries"
    />
    <MoneyGivingTable
      v-else-if="activeTab === 'money'"
      :rows="moneyRows"
    />
    <MailLogList
      v-else
      :entries="mailEntries"
    />
  </div>
</template>
