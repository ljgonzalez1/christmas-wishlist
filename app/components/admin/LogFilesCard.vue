<script setup lang="ts">
import type { LogFilesInfo } from '#shared/contracts/admin'
import { useI18n } from '~/composables/i18n'
import { useLogCopies } from '~/composables/log-copies'
import { formatByteSize } from '~/utils/quantity-format'

/** The files of the rolling log, each opened or downloaded from a fresh copy on the photo address. */
defineProps<{ logs: LogFilesInfo }>()
const { translate, formatShortDateTime } = useI18n()
const { preparing, copies, openLogFile } = useLogCopies()
</script>

<template>
  <section class="card grid gap-2 sm:gap-3">
    <h2 class="section-title">
      {{ translate('admin.system.logs') }}
    </h2>
    <p class="text-sm text-muted">
      {{ translate('admin.system.logsLead') }}
    </p>
    <p class="text-xs text-muted">
      {{ translate('admin.system.logFiles', { count: logs.files.length }) }} · {{ formatByteSize(logs.bytes) }}
    </p>
    <ul
      v-if="logs.files.length"
      class="grid gap-1.5"
    >
      <li
        v-for="file in logs.files"
        :key="file.name"
        class="glass-soft grid gap-1.5 px-3 py-2"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="min-w-0 flex-1 basis-56">
            <span class="block break-all font-mono text-sm font-bold">{{ file.name }}</span>
            <span class="block text-xs text-muted">
              {{ translate(file.isCurrent ? 'admin.system.logCurrent' : 'admin.system.logArchive') }} · {{ formatByteSize(file.bytes) }} · {{ formatShortDateTime(file.modifiedAt) }}
            </span>
          </span>
          <span class="flex flex-wrap gap-1.5">
            <button
              v-if="file.isCurrent"
              type="button"
              class="btn btn-ghost btn-sm"
              :disabled="preparing !== null"
              @click="openLogFile(file.name, 'view')"
            >
              <LottieIcon name="search" /> {{ preparing === file.name ? translate('admin.system.logPreparing') : translate('admin.system.logOpen') }}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              :disabled="preparing !== null"
              @click="openLogFile(file.name, 'download')"
            >
              <LottieIcon name="download" /> {{ translate('admin.system.logDownload') }}
            </button>
          </span>
        </div>
        <p
          v-if="copies[file.name]"
          class="text-xs text-muted"
        >
          {{ translate('admin.system.logReady', { name: copies[file.name]!.name, size: formatByteSize(copies[file.name]!.bytes), time: formatShortDateTime(copies[file.name]!.expiresAt) }) }}
          <a
            :href="copies[file.name]!.url"
            target="_blank"
            rel="noopener noreferrer"
            class="link"
          >{{ translate('admin.system.logOpenAgain') }}</a>
        </p>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-muted"
    >
      {{ translate('admin.system.logsEmpty') }}
    </p>
  </section>
</template>
