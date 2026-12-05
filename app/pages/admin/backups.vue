<script setup lang="ts">
import type { BackupEntry } from '#shared/contracts/backups'
import type { MessageKey } from '#shared/i18n/message-types'
import { useBackupJob } from '~/composables/backup-job'
import { useBackupOverview } from '~/composables/backup-overview'
import { useI18n } from '~/composables/i18n'
import { formatByteSize } from '~/utils/quantity-format'

/**
 * Backups (16.7.0): back up now (any time, automatic backups on or not), the automatic schedule, a backup from the
 * admin's computer, and every backup kept in the backups bucket (download, restore, delete). The job's bar and log
 * are shown above, on every admin page.
 */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('backups.title') }))
const { job } = useBackupJob()
const {
  overview, isBusy, uploadPercent, startBackup, startRestore, rescan, saveSchedule, deleteBackup, downloadBackup, uploadBackup,
} = await useBackupOverview()
const restoring = ref<BackupEntry | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const isJobRunning = computed(() => job.value?.status === 'running' || overview.value?.job?.status === 'running')

function pickFile(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) void uploadBackup(file)
  if (fileInput.value) fileInput.value.value = ''
}
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <PageHeader
      :title="translate('backups.title')"
      :lead="translate('backups.lead')"
    />
    <div
      v-if="!overview"
      class="grid place-items-center py-16"
    >
      <AppLoader />
    </div>
    <template v-else>
      <p
        v-if="overview.blocked"
        role="note"
        class="glass-soft border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold"
      >
        {{ translate(`backups.blocked.${overview.blocked}` as MessageKey) }}
      </p>
      <section class="card grid gap-2 sm:gap-3">
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="isBusy || isJobRunning || !!overview.blocked"
            @click="startBackup"
          >
            <LottieIcon name="download" /> {{ translate('backups.backupNow') }}
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            :disabled="isBusy || isJobRunning || !!overview.blocked"
            @click="fileInput?.click()"
          >
            <LottieIcon name="plus" /> {{ uploadPercent === null ? translate('backups.upload') : translate('backups.uploading', { percent: uploadPercent }) }}
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            :disabled="isBusy || !!overview.blocked"
            @click="rescan"
          >
            <LottieIcon name="search" /> {{ translate('backups.rescan') }}
          </button>
          <input
            ref="fileInput"
            type="file"
            accept=".zip,application/zip"
            class="hidden"
            @change="pickFile"
          >
        </div>
        <p class="hint">
          {{ translate('backups.backupNowHint', { minutes: Math.round(overview.freezeMaxSeconds / 60) }) }}
          {{ translate('backups.uploadHint', { size: formatByteSize(overview.uploadMaxBytes) }) }}
        </p>
      </section>
      <BackupScheduleCard
        :schedule="overview.schedule"
        :next-automatic="overview.nextAutomatic"
        :time-zone="overview.timeZone"
        :is-busy="isBusy"
        @save="saveSchedule"
      />
      <BackupList
        :backups="overview.backups"
        :app-version="overview.appVersion"
        :is-busy="isBusy"
        :is-job-running="isJobRunning"
        @download="downloadBackup"
        @restore="restoring = $event"
        @remove="deleteBackup"
      />
      <BackupRestoreDialog
        :entry="restoring"
        :restore-minutes="Math.round(overview.restoreMaxSeconds / 60)"
        @close="restoring = null"
        @restore="startRestore"
      />
    </template>
  </div>
</template>
