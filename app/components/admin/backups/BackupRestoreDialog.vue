<script setup lang="ts">
import type { BackupEntry } from '#shared/contracts/backups'
import { useI18n } from '~/composables/i18n'

/**
 * Restoring takes three answers (16.7.0): the confirmation (which backup, what is replaced), whether to keep the
 * current state as a backup of its own first (a temporary copy is always made anyway), and a last warning (the
 * site closes; signing out means not getting back in until it ends). Closing any of them cancels.
 */
const props = defineProps<{ entry: BackupEntry | null, restoreMinutes: number }>()
const emit = defineEmits<{ close: [], restore: [entry: BackupEntry, keepPreviousAsBackup: boolean] }>()
const { translate, formatShortDateTime } = useI18n()
const step = ref<'confirm' | 'keep' | 'warn'>('confirm')
const keepPreviousAsBackup = ref(true)
watch(() => props.entry, () => {
  step.value = 'confirm'
  keepPreviousAsBackup.value = true
})

function chooseKeep(isKept: boolean): void {
  keepPreviousAsBackup.value = isKept
  step.value = 'warn'
}

function confirmRestore(): void {
  if (props.entry) emit('restore', props.entry, keepPreviousAsBackup.value)
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="!!entry && step === 'confirm'"
    :title="translate('backups.confirm.title')"
    size="sm"
    @close="emit('close')"
  >
    <p v-if="entry">
      {{ translate('backups.confirm.lead', { date: formatShortDateTime(entry.createdAt) }) }}
    </p>
    <p
      v-if="entry"
      class="mt-2 break-all font-mono text-xs text-muted"
    >
      {{ entry.name }}
    </p>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('close')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        @click="step = 'keep'"
      >
        {{ translate('backups.restore') }}
      </button>
    </template>
  </BaseModal>
  <BaseModal
    :open="!!entry && step === 'keep'"
    :title="translate('backups.confirm.keepTitle')"
    size="sm"
    @close="emit('close')"
  >
    <p>{{ translate('backups.confirm.keepLead') }}</p>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="chooseKeep(false)"
      >
        {{ translate('backups.confirm.keepNo') }}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        @click="chooseKeep(true)"
      >
        {{ translate('backups.confirm.keepYes') }}
      </button>
    </template>
  </BaseModal>
  <BaseModal
    :open="!!entry && step === 'warn'"
    :title="translate('backups.confirm.warnTitle')"
    size="sm"
    @close="emit('close')"
  >
    <p class="font-semibold">
      ⚠️ {{ translate('backups.confirm.warnLead', { minutes: restoreMinutes }) }}
    </p>
    <template #footer>
      <button
        type="button"
        class="btn btn-ghost"
        @click="emit('close')"
      >
        {{ translate('common.cancel') }}
      </button>
      <button
        type="button"
        class="btn btn-danger"
        @click="confirmRestore"
      >
        {{ translate('backups.confirm.warnAccept') }}
      </button>
    </template>
  </BaseModal>
</template>
