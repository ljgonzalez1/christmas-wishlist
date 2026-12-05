<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * After every data-entry label: a red asterisk when the field must be filled (announced as "required"),
 * "(recommended)" when the admin recommends filling it (16.9.0) or "(optional)" when it may stay empty. Switches,
 * checkboxes and filters carry no mark.
 */
withDefaults(defineProps<{ isRequired: boolean, isRecommended?: boolean }>(), { isRecommended: false })
const { translate } = useI18n()
</script>

<template>
  <span
    v-if="isRequired"
    class="ln-required-mark text-bad"
  ><span aria-hidden="true"> *</span><span class="sr-only"> ({{ translate('common.required') }})</span></span>
  <span
    v-else-if="isRecommended"
    class="font-semibold text-gold-600 dark:text-gold-400"
  > ({{ translate('common.recommended') }})</span>
  <span
    v-else
    class="font-normal text-muted"
  > ({{ translate('common.optional') }})</span>
</template>
