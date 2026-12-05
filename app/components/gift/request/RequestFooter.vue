<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * 16.14.0: the request's buttons, as in every screen of the sketch: Cancel on one side; Back (when there is a screen
 * before) and the screen's main action on the other, plus "add another" in a list. The main action stays visibly
 * locked until the screen is complete; trying it anyway shows what is missing.
 */
defineProps<{
  formId: string
  primaryLabel: string
  secondaryLabel: string | null
  canGoBack: boolean
  canContinue: boolean
  isBusy: boolean
}>()
const emit = defineEmits<{ cancel: [], back: [], secondary: [] }>()
const { translate } = useI18n()
</script>

<template>
  <div class="flex w-full flex-wrap items-center justify-between gap-2">
    <button
      type="button"
      class="btn btn-ghost"
      :disabled="isBusy"
      @click="emit('cancel')"
    >
      {{ translate('common.cancel') }}
    </button>
    <span class="ml-auto flex flex-wrap justify-end gap-2">
      <button
        v-if="canGoBack"
        type="button"
        class="btn btn-ghost"
        :disabled="isBusy"
        @click="emit('back')"
      >
        <span aria-hidden="true">←</span> {{ translate('common.back') }}
      </button>
      <button
        v-if="secondaryLabel"
        type="button"
        class="btn btn-ghost"
        :disabled="isBusy"
        @click="emit('secondary')"
      >
        + {{ secondaryLabel }}
      </button>
      <button
        type="submit"
        class="btn btn-primary"
        :form="formId"
        :class="{ 'cursor-not-allowed opacity-55': !canContinue }"
        :aria-disabled="!canContinue || isBusy"
      >
        <span
          v-if="isBusy"
          class="spinner"
          aria-hidden="true"
        />{{ primaryLabel }} <span aria-hidden="true">→</span>
      </button>
    </span>
  </div>
</template>
