<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** "* Required" once per form; hidden (CSS :has) in forms without any asterisk. */
const { translate } = useI18n()
</script>

<template>
  <p class="ln-required-legend text-xs text-muted">
    <span
      class="text-bad"
      aria-hidden="true"
    >*</span> {{ translate('common.requiredLegend') }}
  </p>
</template>
