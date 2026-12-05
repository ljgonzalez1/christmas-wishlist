<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * Saving the settings (16.10.1): a bar that stays in sight at the bottom while the groups change, saying whether
 * something is waiting to be saved (in any group), with "Discard changes" and "Save changes", and the form's error.
 */
defineProps<{ hasUnsavedChanges: boolean, isSaving: boolean, formError: string }>()
const emit = defineEmits<{ discard: [] }>()
const { translate } = useI18n()
</script>

<template>
  <div
    class="glass-strong sticky bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-2 p-2 sm:gap-3 sm:p-3"
    :class="hasUnsavedChanges ? 'ring-2 ring-gold-400/80' : ''"
  >
    <p
      class="flex min-w-0 items-center gap-2 text-xs font-semibold sm:text-sm"
      role="status"
    >
      <span
        class="size-2.5 shrink-0 rounded-full"
        :class="hasUnsavedChanges ? 'bg-gold-500' : 'bg-ok'"
        aria-hidden="true"
      />
      <span
        v-if="formError"
        class="text-bad"
      >{{ formError }}</span>
      <span v-else>{{ hasUnsavedChanges ? translate('admin.settings.saveBarUnsaved') : translate('admin.settings.saveBarSaved') }}</span>
    </p>
    <div class="flex shrink-0 gap-1.5 sm:gap-2">
      <button
        v-if="hasUnsavedChanges"
        type="button"
        class="btn btn-ghost btn-sm whitespace-nowrap"
        :disabled="isSaving"
        @click="emit('discard')"
      >
        <span
          class="sm:hidden"
          aria-hidden="true"
        >{{ translate('admin.settings.saveBarDiscardShort') }}</span>
        <span class="max-sm:sr-only">{{ translate('admin.settings.saveBarDiscard') }}</span>
      </button>
      <button
        type="submit"
        class="btn btn-primary btn-sm whitespace-nowrap"
        :disabled="isSaving || !hasUnsavedChanges"
      >
        <span
          v-if="isSaving"
          class="spinner"
          aria-hidden="true"
        />
        {{ translate('common.saveChanges') }}
      </button>
    </div>
  </div>
</template>
