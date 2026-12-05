<script setup lang="ts">
import type { MailDeliveryStatus, MailLogEntry } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'

/** E-mails sent (or not), newest first. */
defineProps<{ entries: MailLogEntry[] }>()
const { translate, formatShortDateTime } = useI18n()
const STATUS_CLASSES: Record<MailDeliveryStatus, string> = { sent: 'border-ok/40 text-ok', failed: 'border-bad/40 text-bad', logged: '', skipped: 'text-muted' }
</script>

<template>
  <ul class="grid gap-1.5 sm:gap-2">
    <li
      v-for="entry in entries"
      :key="entry.id"
      class="glass-soft grid gap-1 bg-surface px-3 py-2 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:px-4"
    >
      <span class="text-muted">{{ formatShortDateTime(entry.createdAt) }}</span>
      <span class="min-w-0 break-words">
        <span class="font-bold">{{ entry.subject }}</span>
        <span class="block text-muted">{{ translate('admin.activity.to') }}: {{ entry.recipient ?? translate('common.dash') }} · {{ entry.template }}</span>
        <span
          v-if="entry.error"
          class="block text-bad"
        >{{ entry.error }}</span>
        <span
          v-if="entry.messageId && !entry.messageId.startsWith('smtp2go:')"
          class="block text-xs text-muted"
        >{{ translate('admin.activity.findInMailbox') }} <code class="select-all break-all">in:anywhere rfc822msgid:{{ entry.messageId.replace(/^<|>$/g, '') }}</code></span>
        <span
          v-else-if="entry.messageId"
          class="block text-xs text-muted"
        >{{ translate('admin.activity.serviceId') }} <code class="select-all break-all">{{ entry.messageId.slice(8) }}</code></span>
      </span>
      <span
        class="chip h-fit w-fit"
        :class="STATUS_CLASSES[entry.status]"
      >{{ entry.status }}</span>
    </li>
  </ul>
</template>
