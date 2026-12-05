<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'

/** The shape of each member's own addresses. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const network = toRef(props.wizard.values, 'network')
</script>

<template>
  <UserPathField
    v-model="network.userPathTemplate"
    :error="errors.userPathTemplate"
  />
</template>
