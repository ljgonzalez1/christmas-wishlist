<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'

/** Which other pages may call the API (computed from the addresses unless edited). */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
</script>

<template>
  <CorsFields
    :network="values.network"
    :errors="errors"
  />
</template>
