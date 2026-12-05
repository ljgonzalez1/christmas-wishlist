<script setup lang="ts">
import type { CustomDictionaryStatus } from '#shared/contracts/password'
import { PASSWORD_DICTIONARY_MAX_BYTES } from '#shared/constants/limits'
import { useI18n } from '~/composables/i18n'
import { useToast } from '~/composables/toast'

/** The site's own list of forbidden passwords: a UTF-8 .txt file, one password per line. */
const props = defineProps<{ dictionary: CustomDictionaryStatus, isBusy: boolean }>()
const emit = defineEmits<{ upload: [file: File], remove: [] }>()
const { translate, formatShortDateTime } = useI18n()
const toast = useToast()
const fileInput = ref<HTMLInputElement | null>(null)
const statusText = computed(() => (props.dictionary.available
  ? translate('admin.passwords.customStatus', { words: props.dictionary.words, file: props.dictionary.fileName ?? '—', date: props.dictionary.uploadedAt ? formatShortDateTime(props.dictionary.uploadedAt) : '—' })
  : translate('admin.passwords.customNone')))

/** Obvious problems are caught here; the server checks the file again (type, size, encoding). */
function emitChosenFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.txt')) return toast.showError(translate('errors.dictionaryType'))
  if (file.size > PASSWORD_DICTIONARY_MAX_BYTES) return toast.showError(translate('common.fileTooLarge'))
  emit('upload', file)
}
</script>

<template>
  <section class="glass-soft grid gap-2 p-2.5 sm:p-3">
    <p class="font-bold">
      {{ translate('admin.passwords.customTitle') }}
    </p>
    <p class="text-sm text-muted">
      {{ translate('admin.passwords.customLead') }}
    </p>
    <p
      class="text-sm font-semibold"
      :class="dictionary.available ? 'text-ok' : 'text-muted'"
    >
      {{ statusText }}
    </p>
    <div class="flex flex-wrap gap-2">
      <input
        ref="fileInput"
        type="file"
        accept=".txt,text/plain"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        @change="emitChosenFile"
      >
      <button
        type="button"
        class="btn btn-ghost"
        :disabled="isBusy"
        @click="fileInput?.click()"
      >
        {{ translate('admin.passwords.customUpload') }}
      </button>
      <button
        v-if="dictionary.available"
        type="button"
        class="btn btn-danger"
        :disabled="isBusy"
        @click="emit('remove')"
      >
        {{ translate('admin.passwords.customRemove') }}
      </button>
    </div>
  </section>
</template>
