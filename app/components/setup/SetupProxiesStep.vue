<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'

/** Reverse proxies in front of each part, if any, and the session domain for sibling names. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
</script>

<template>
  <ProxyFields
    :network="values.network"
    :errors="errors"
  />
</template>
