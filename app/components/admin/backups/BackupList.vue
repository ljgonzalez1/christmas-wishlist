<script setup lang="ts">
import type { BackupEntry } from '#shared/contracts/backups'
import { useI18n } from '~/composables/i18n'
import { formatByteSize } from '~/utils/quantity-format'

/**
 * Every backup with its version (16.7.0): download, restore (only those of this very version and database
 * structure: the others are kept but their button stays disabled, with the reason), delete.
 */
defineProps<{ backups: BackupEntry[], appVersion: string, isBusy: boolean, isJobRunning: boolean }>()
const emit = defineEmits<{ download: [entry: BackupEntry], restore: [entry: BackupEntry], remove: [entry: BackupEntry] }>()
const { translate, formatShortDateTime } = useI18n()
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <EmptyState
      v-if="!backups.length"
      :text="translate('backups.empty')"
    />
    <div
      v-else
      class="overflow-x-auto"
    >
      <table class="w-full min-w-[40rem] text-left text-sm">
        <thead class="whitespace-nowrap text-xs uppercase tracking-wide text-muted">
          <tr>
            <th class="px-2 py-1.5">
              {{ translate('backups.columns.date') }}
            </th>
            <th class="px-2 py-1.5">
              {{ translate('backups.columns.version') }}
            </th>
            <th class="px-2 py-1.5">
              {{ translate('backups.columns.size') }}
            </th>
            <th class="px-2 py-1.5">
              {{ translate('backups.columns.contents') }}
            </th>
            <th class="px-2 py-1.5">
              {{ translate('backups.columns.kind') }}
            </th>
            <th class="px-2 py-1.5 text-right">
              {{ translate('backups.columns.actions') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="entry in backups"
            :key="entry.id"
            class="border-t border-line-soft align-top"
          >
            <td class="px-2 py-2">
              <span class="block font-bold">{{ formatShortDateTime(entry.createdAt) }}</span>
              <span class="block break-all font-mono text-xs text-muted">{{ entry.name }}</span>
            </td>
            <td class="px-2 py-2">
              <span class="block font-mono">v{{ entry.appVersion }}</span>
              <span
                class="block text-xs font-bold"
                :class="entry.compatibility === 'compatible' ? 'text-ok' : 'text-warn'"
              >{{ translate(`backups.compatibility.${entry.compatibility}`) }}</span>
            </td>
            <td class="whitespace-nowrap px-2 py-2">
              {{ formatByteSize(entry.bytes) }}
            </td>
            <td class="px-2 py-2 text-xs">
              {{ translate('backups.contents', { rows: entry.rows, files: entry.files }) }}
            </td>
            <td class="px-2 py-2 text-xs">
              {{ translate(`backups.kinds.${entry.kind}`) }}
            </td>
            <td class="px-2 py-2">
              <span class="flex flex-wrap justify-end gap-1.5">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  @click="emit('download', entry)"
                >
                  <LottieIcon name="download" /> {{ translate('backups.download') }}
                </button>
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  :disabled="isBusy || isJobRunning || entry.compatibility !== 'compatible'"
                  :title="entry.compatibility !== 'compatible' ? translate('backups.restoreDisabled', { version: appVersion }) : undefined"
                  @click="emit('restore', entry)"
                >
                  {{ translate('backups.restore') }}
                </button>
                <button
                  type="button"
                  class="btn btn-ghost btn-sm text-bad"
                  :disabled="isBusy || isJobRunning"
                  @click="emit('remove', entry)"
                >
                  <LottieIcon name="trash" /> {{ translate('backups.delete') }}
                </button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
