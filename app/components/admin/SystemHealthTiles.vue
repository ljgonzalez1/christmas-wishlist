<script setup lang="ts">
import { STORAGE } from '#shared/config/storage'
import type { AdminSystemInfo } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import { formatByteSize, formatUptime } from '~/utils/quantity-format'

/** The site as a whole, the database and the photo store. */
defineProps<{ info: AdminSystemInfo }>()
const { translate, localeProfile } = useI18n()
const STATE_CLASSES = { ok: 'text-ok', degraded: 'text-warn', down: 'text-bad' } as const
const usageAlertPercent = STORAGE.usageAlertPercent
</script>

<template>
  <section
    class="ln-stagger grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:gap-3 lg:grid-cols-3"
    :aria-label="translate('admin.system.health')"
  >
    <div class="glass grid content-start gap-1 p-3 sm:p-4">
      <p class="text-sm font-semibold text-muted">
        {{ translate('admin.system.site') }}
      </p>
      <p
        class="text-lg font-extrabold"
        :class="STATE_CLASSES[info.status.state]"
      >
        {{ info.status.state === 'ok' ? '✔' : '⚠' }} {{ translate(`admin.system.state_${info.status.state}`) }}
      </p>
      <p class="text-xs text-muted">
        {{ translate('admin.system.version', { version: info.version }) }} · {{ translate('admin.system.uptime', { time: formatUptime(info.uptimeSeconds) }) }}
      </p>
    </div>
    <div class="glass grid content-start gap-1 p-3 sm:p-4">
      <p class="text-sm font-semibold text-muted">
        {{ translate('admin.system.database') }}
      </p>
      <p
        class="font-bold"
        :class="info.database.up ? 'text-ok' : 'text-bad'"
      >
        {{ info.database.up ? translate('admin.system.up') : translate('admin.system.down') }}
      </p>
      <p class="text-xs text-muted">
        PostgreSQL {{ info.database.version ?? '—' }} · {{ formatByteSize(info.database.sizeBytes, localeProfile.decimalSeparator) }}
      </p>
    </div>
    <div class="glass grid content-start gap-1 p-3 sm:p-4">
      <p class="text-sm font-semibold text-muted">
        {{ translate('admin.system.storage') }}
      </p>
      <p
        class="font-bold"
        :class="info.storage.up ? 'text-ok' : 'text-bad'"
      >
        {{ info.storage.up ? translate('admin.system.up') : translate('admin.system.down') }}
      </p>
      <ul class="grid gap-1.5 text-xs">
        <li
          v-for="volume in info.storage.volumes"
          :key="volume.path"
          class="grid gap-0.5"
        >
          <span class="flex justify-between gap-2 text-muted">
            <span class="truncate">{{ volume.name }}</span>
            <span :class="volume.percent >= usageAlertPercent ? 'font-bold text-bad' : ''">{{ translate('admin.system.volumeUsage', { percent: volume.percent, total: formatByteSize(volume.totalBytes, localeProfile.decimalSeparator) }) }}</span>
          </span>
          <span
            class="block h-1.5 overflow-hidden rounded-full bg-line-soft"
            aria-hidden="true"
          ><span
            class="block h-full rounded-full"
            :class="volume.percent >= usageAlertPercent ? 'bg-bad' : 'bg-pine-500'"
            :style="{ width: `${volume.percent}%` }"
          /></span>
        </li>
      </ul>
    </div>
  </section>
</template>
