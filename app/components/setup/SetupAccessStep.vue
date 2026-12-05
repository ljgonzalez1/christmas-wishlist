<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'

/** Who joins and what members may do (all of it changes later in the panel). */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
</script>

<template>
  <AccessFields :values="values.access" />
</template>
