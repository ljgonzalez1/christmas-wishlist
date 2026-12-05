<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useKeyRotation } from '~/composables/key-rotation'

/** The site's own keys: fingerprints, where each comes from, and replacing the ones that can be replaced. */
const { translate } = useI18n()
const { keys, rotatableNames, draft, errors, isSaving, rotateKey } = await useKeyRotation()
const { fieldErrors, formError } = errors
</script>

<template>
  <FormCard
    :title="translate('admin.infrastructure.keysTitle')"
    :lead="translate('admin.infrastructure.keysLead')"
    :error="formError"
    :is-saving="isSaving"
    @submit="rotateKey"
  >
    <ul class="grid gap-2">
      <li
        v-for="entry in keys ?? []"
        :key="entry.name"
        class="glass-soft grid gap-0.5 p-3 text-sm"
      >
        <span class="font-bold">{{ translate(`setup.key_${entry.name}`) }}</span>
        <span class="font-mono text-muted">{{ translate('admin.infrastructure.keyFingerprint', { fingerprint: entry.fingerprint }) }}</span>
        <span class="hint">{{ translate(`admin.infrastructure.keyNote_${entry.name}`) }}{{ entry.isFromEnvironment ? ` ${translate('setup.keyFromEnv')}` : '' }}</span>
      </li>
    </ul>
    <template v-if="rotatableNames.length">
      <ChoiceChips
        v-model="draft.name"
        :label="translate('admin.infrastructure.keyToRotate')"
        :options="rotatableNames.map(name => ({ value: name, label: name }))"
      />
      <FormField
        v-slot="{ id, describedBy, isInvalid }"
        optional
        :label="translate('admin.infrastructure.keyNewValue')"
        :hint="translate('admin.infrastructure.keyNewValueHint')"
        :error="fieldErrors.value"
      >
        <input
          :id="id"
          v-model="draft.value"
          class="input font-mono text-sm"
          autocomplete="off"
          spellcheck="false"
          data-raw
          :aria-invalid="isInvalid"
          :aria-describedby="describedBy"
        >
      </FormField>
      <ConfirmPasswordField
        v-model="draft.currentPassword"
        :error="fieldErrors.currentPassword"
      />
    </template>
  </FormCard>
</template>
