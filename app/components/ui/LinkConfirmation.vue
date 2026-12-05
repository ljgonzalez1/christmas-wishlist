<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** Layout of the pages opened from an e-mailed link: an explanation and one explicit button (never automatic). */
defineProps<{ title: string, lead?: string, buttonLabel: string, isLinkValid: boolean, isBusy: boolean, errorMessage: string, resultMessage: string }>()
const emit = defineEmits<{ confirm: [] }>()
const { translate } = useI18n()
</script>

<template>
  <div>
    <h1 class="title-display text-fluid-h1">
      {{ title }}
    </h1>
    <p
      v-if="!isLinkValid"
      class="field-error mt-4"
    >
      {{ translate('errors.linkInvalid') }}
    </p>
    <div
      v-else-if="resultMessage"
      class="mt-4 grid gap-3"
    >
      <p
        class="glass-soft border-ok/40 bg-ok/10 p-3 font-semibold sm:p-4"
        role="status"
      >
        {{ resultMessage }}
      </p>
      <slot name="result" />
    </div>
    <div
      v-else
      class="mt-4 grid gap-3"
    >
      <p
        v-if="lead"
        class="text-muted"
      >
        {{ lead }}
      </p>
      <p
        v-if="errorMessage"
        class="field-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>
      <button
        type="button"
        class="btn btn-primary w-full sm:w-fit"
        :disabled="isBusy"
        @click="emit('confirm')"
      >
        {{ buttonLabel }}
      </button>
    </div>
  </div>
</template>
