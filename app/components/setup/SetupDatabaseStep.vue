<script setup lang="ts">
import type { SetupWizard } from '~/composables/setup-wizard'

/** PostgreSQL (Docker's by default): tested on demand, saved and prepared when continuing. */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
</script>

<template>
  <div class="grid gap-4">
    <DatabaseFields
      v-model:change-password="values.changeDatabasePassword"
      v-model:new-password="values.newDatabasePassword"
      :values="values.database"
      :errors="errors"
    />
    <ConnectionTestRow
      :check="wizard.databaseTest.check.value"
      :is-testing="wizard.databaseTest.isTesting.value"
      @test="wizard.databaseTest.testConnection"
    />
  </div>
</template>
