<script setup lang="ts">
import type { BackupLogLine } from '#shared/contracts/backups'
import type { MessageKey } from '#shared/i18n/message-types'
import { useBackupJob } from '~/composables/backup-job'
import { useI18n } from '~/composables/i18n'

/**
 * The backup or restore in progress (16.7.0), on every admin page: ONE bar for the whole job (its steps weighed by
 * how long each takes), the step running, until when the site is closed at the latest, and the job's log as it
 * happens. It keeps working while the site is closed (the server answers it from memory).
 */
const { translate, formatShortDateTime } = useI18n()
const { job, isVisible, watchJob, dismiss } = useBackupJob()
watchJob()
const isLogOpen = ref(true)
const logList = ref<HTMLOListElement | null>(null)

const isRunning = computed(() => job.value?.status === 'running')
const title = computed(() => {
  if (!job.value) return ''
  const type = job.value.type
  if (job.value.status === 'running') return translate(type === 'backup' ? 'backups.job.backupRunning' : 'backups.job.restoreRunning')
  if (job.value.status === 'succeeded') return translate(type === 'backup' ? 'backups.job.backupDone' : 'backups.job.restoreDone')
  return translate(type === 'backup' ? 'backups.job.backupFailed' : 'backups.job.restoreFailed')
})
const tone = computed(() => (job.value?.status === 'failed' ? 'border-bad/50 bg-bad/10' : job.value?.status === 'succeeded' ? 'border-ok/50 bg-ok/10' : 'border-primary/40'))

function describeLine(line: BackupLogLine): string {
  return translate(`backups.log.${line.key}` as MessageKey, line.params)
}

/** After a restore every page shows other data: the whole site is loaded again */
function reloadSite(): void {
  window.location.reload()
}

function formatClock(value: string): string {
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// The newest line stays in view while the log grows
watch(() => job.value?.log.length, () => nextTick(() => {
  if (logList.value) logList.value.scrollTop = logList.value.scrollHeight
}))
</script>

<template>
  <section
    v-if="job && isVisible"
    class="glass container-app mt-2 grid gap-2 border p-3"
    :class="tone"
    role="status"
    aria-live="polite"
  >
    <div class="flex flex-wrap items-center gap-2">
      <strong class="min-w-0 flex-1">{{ title }}</strong>
      <span class="font-mono text-sm font-bold">{{ job.percent.toFixed(job.percent < 100 ? 1 : 0) }} %</span>
    </div>
    <div
      class="h-3 overflow-hidden rounded-full bg-surface-strong"
      role="progressbar"
      :aria-valuenow="Math.round(job.percent)"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="title"
    >
      <div
        class="h-full rounded-full transition-[width] duration-700"
        :class="job.status === 'failed' ? 'bg-bad' : job.status === 'succeeded' ? 'bg-ok' : 'bg-primary'"
        :style="{ width: `${job.percent}%` }"
      />
    </div>
    <p
      v-if="isRunning"
      class="text-sm"
    >
      {{ translate(`backups.steps.${job.step}` as MessageKey) }}
      <template v-if="job.closedUntil">
        · {{ translate('backups.job.closedUntil', { time: formatShortDateTime(job.closedUntil) }) }}
      </template>
    </p>
    <p
      v-if="isRunning && job.closedUntil"
      class="text-xs font-bold text-warn"
    >
      {{ translate('backups.job.stayHere') }}
    </p>
    <ol
      v-if="isLogOpen"
      ref="logList"
      class="glass-soft max-h-56 overflow-y-auto px-3 py-2 font-mono text-xs leading-relaxed"
    >
      <li
        v-for="(line, index) in job.log"
        :key="index"
        :class="line.level === 'error' ? 'text-bad' : line.level === 'warn' ? 'text-warn' : ''"
      >
        <span class="opacity-60">{{ formatClock(line.at) }}</span> {{ describeLine(line) }}
      </li>
    </ol>
    <div class="flex flex-wrap gap-1.5">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :aria-expanded="isLogOpen"
        @click="isLogOpen = !isLogOpen"
      >
        {{ isLogOpen ? translate('backups.job.hideLog') : translate('backups.job.showLog') }}
      </button>
      <button
        v-if="!isRunning && job.type === 'restore' && job.status === 'succeeded'"
        type="button"
        class="btn btn-primary btn-sm"
        @click="reloadSite"
      >
        {{ translate('backups.job.reload') }}
      </button>
      <button
        v-if="!isRunning"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="dismiss"
      >
        {{ translate('backups.job.dismiss') }}
      </button>
    </div>
  </section>
</template>
