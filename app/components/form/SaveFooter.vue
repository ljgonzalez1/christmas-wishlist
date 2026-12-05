<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useI18n } from '~/composables/i18n'

/** The end of a form that saves: its error (if any) and the submit button (off while there is no connection). */
withDefaults(defineProps<{ error?: string, isSaving: boolean, label?: string }>(), { error: '', label: '' })
const { translate } = useI18n()
const connection = useConnectionState()
const isOffline = computed(() => isReadOnlyConnection(connection.value))
</script>

<template>
  <div class="grid gap-2 sm:col-span-2">
    <RequiredLegend />
    <p
      v-if="error"
      class="field-error"
      role="alert"
    >
      {{ error }}
    </p>
    <div>
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="isSaving || isOffline"
      >
        <span
          v-if="isSaving"
          class="spinner"
          aria-hidden="true"
        />{{ label || translate('common.save') }}
      </button>
      <p
        v-if="isOffline"
        class="hint"
      >
        {{ connection === 'maintenance' ? translate('errors.maintenance') : translate('errors.offline') }}
      </p>
    </div>
  </div>
</template>
