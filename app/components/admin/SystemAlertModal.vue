<script setup lang="ts">
import { LOG_CURRENT_FILE } from '#shared/constants/log-files'
import { useI18n } from '~/composables/i18n'
import { useLogCopies } from '~/composables/log-copies'
import { useSystemAlertDetail } from '~/composables/system-alert-detail'

/**
 * One problem of the admin's log, read right here: what it is, how often and when, the stored detail (stack) and
 * every occurrence found in the log files with the lines around it. The excerpt can be copied or saved; the whole
 * file opens from a fresh copy on the photo address.
 */
const props = defineProps<{ fingerprint: string | null }>()
const emit = defineEmits<{ close: [], dismiss: [fingerprint: string] }>()
const { translate } = useI18n()
const { preparing, openLogFile } = useLogCopies()
const { detail, failure, isLoading, facts, isProblemLine, copyExcerpt, saveExcerpt } = useSystemAlertDetail(() => props.fingerprint)

function dismiss(): void {
  if (props.fingerprint) emit('dismiss', props.fingerprint)
}
</script>

<template>
  <BaseModal
    :open="fingerprint !== null"
    :title="translate('admin.system.alertDetailTitle')"
    size="xl"
    @close="emit('close')"
  >
    <div
      v-if="isLoading"
      class="grid place-items-center py-12"
    >
      <AppLoader />
    </div>
    <p
      v-else-if="failure"
      class="text-sm text-bad"
      role="alert"
    >
      {{ failure }}
    </p>
    <div
      v-else-if="detail"
      class="grid min-w-0 gap-3 sm:gap-4"
    >
      <p class="break-words font-bold">
        {{ detail.alert.summary }}
      </p>
      <dl class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
        <div
          v-for="fact in facts"
          :key="fact.label"
          class="glass-soft grid min-w-0 gap-0.5 px-2.5 py-1.5"
        >
          <dt class="text-xs text-muted">
            {{ fact.label }}
          </dt>
          <dd class="break-words font-semibold">
            {{ fact.value }}
          </dd>
        </div>
      </dl>
      <section class="grid min-w-0 gap-1.5">
        <h3 class="font-bold">
          {{ translate('admin.system.alertDetail') }}
        </h3>
        <pre class="ln-log-block">{{ detail.detail }}</pre>
      </section>
      <section class="grid min-w-0 gap-1.5">
        <h3 class="font-bold">
          {{ translate('admin.system.alertLog') }}
        </h3>
        <p class="text-xs text-muted">
          {{ translate('admin.system.alertLogLead') }}
        </p>
        <p
          v-if="!detail.log.entries.length"
          class="text-sm text-muted"
        >
          {{ translate('admin.system.alertLogEmpty') }}
        </p>
        <pre
          v-for="(entry, index) in detail.log.entries"
          :key="index"
          class="ln-log-block"
        ><span
          v-for="(line, lineIndex) in entry.lines"
          :key="lineIndex"
          class="block"
          :class="isProblemLine(line) ? 'ln-log-hit' : 'text-muted'"
        >{{ line }}</span></pre>
        <p
          v-if="!detail.log.isComplete"
          class="text-xs text-muted"
        >
          {{ translate('admin.system.alertLogPartial', { files: detail.log.files.join(', ') }) }}
        </p>
      </section>
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="!detail"
        :title="translate('admin.system.alertCopy')"
        @click="copyExcerpt"
      >
        <LottieIcon name="copy" /> <span class="max-sm:sr-only">{{ translate('admin.system.alertCopy') }}</span>
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="!detail"
        :title="translate('admin.system.alertSaveExcerpt')"
        @click="saveExcerpt"
      >
        <LottieIcon name="download" /> <span class="max-sm:sr-only">{{ translate('admin.system.alertSaveExcerpt') }}</span>
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="preparing !== null"
        :title="translate('admin.system.alertFullLog')"
        @click="openLogFile(LOG_CURRENT_FILE, 'view')"
      >
        <LottieIcon name="search" /> <span class="max-sm:sr-only">{{ preparing ? translate('admin.system.logPreparing') : translate('admin.system.alertFullLog') }}</span>
      </button>
      <button
        v-if="detail && !detail.alert.resolvedAt"
        type="button"
        class="btn btn-primary btn-sm"
        @click="dismiss"
      >
        <LottieIcon name="check" /> {{ translate('admin.system.alertDismiss') }}
      </button>
    </template>
  </BaseModal>
</template>
