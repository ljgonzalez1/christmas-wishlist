<script setup lang="ts">
import type { AuditEntry } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'

/** Who did what (acting as someone else included), newest first. */
defineProps<{ entries: AuditEntry[] }>()
const { translate, formatShortDateTime } = useI18n()
</script>

<template>
  <ul class="grid gap-1.5 sm:gap-2">
    <li
      v-for="entry in entries"
      :key="entry.id"
      class="glass-soft grid gap-1 bg-surface px-3 py-2 text-sm sm:grid-cols-[10rem_minmax(0,1fr)] sm:px-4"
    >
      <span class="text-muted">{{ formatShortDateTime(entry.createdAt) }}</span>
      <span class="min-w-0 break-words">
        <code class="font-bold">{{ entry.action }}</code>
        <span v-if="entry.actorUsername"> · {{ entry.actorUsername }}</span>
        <span
          v-if="entry.impersonatorUsername"
          class="text-warn"
        > · {{ translate('admin.activity.via', { username: entry.impersonatorUsername }) }}</span>
        <span
          v-if="entry.targetType"
          class="text-muted"
        > · {{ entry.targetType }} {{ entry.targetId }}</span>
        <span
          v-if="entry.ip"
          class="text-muted"
        > · {{ entry.ip }}</span>
      </span>
    </li>
  </ul>
</template>
