<script setup lang="ts">
import { normalizeEndpointEntry } from '#shared/network/endpoints'
import type { SetupWizard } from '~/composables/setup-wizard'
import { useI18n } from '~/composables/i18n'

/**
 * Where files are kept (Docker's storage by default, tested on demand: the test also creates the buckets), the four
 * buckets (the system files' one is .env's) and where they are served (<entry>/<bucket>/…).
 */
const props = defineProps<{ wizard: SetupWizard, errors: Record<string, string> }>()
const values = props.wizard.values
const network = toRef(values, 'network')
const { translate } = useI18n()
const FIXED_ROLES = ['assets'] as const
</script>

<template>
  <div class="grid gap-4">
    <StorageFields
      :values="values.storage"
      :errors="errors"
    />
    <BucketFields
      :values="values.buckets"
      :errors="errors"
      :fixed-roles="FIXED_ROLES"
    />
    <ConnectionTestRow
      :check="wizard.storageTest.check.value"
      :is-testing="wizard.storageTest.isTesting.value"
      @test="wizard.storageTest.testConnection"
    />
    <EntryListField
      v-model="network.cdnEntries"
      required
      :label="translate('setup.cdnEntries')"
      :hint="translate('setup.cdnEntriesHint')"
      :placeholder="translate('setup.filePlaceholder')"
      :normalize="normalizeEndpointEntry"
      :invalid-message="translate('validation.endpoint')"
      :error="errors.cdnEntries"
    />
  </div>
</template>
