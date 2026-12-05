<script setup lang="ts">
import { fillUserPrefix } from '#shared/network/paths'
import { useI18n } from '~/composables/i18n'

/** The template of each member's own pages, with the valid variables and a live example (an invented member). */
const template = defineModel<string>({ required: true })
defineProps<{ error?: string }>()
const { translate } = useI18n()
const EXAMPLE_MEMBER = { USERNAME: 'ana', UUID: '0b9f5a3e-7c1d-4e2a-9f6b-3d8c2a1e5f40', PUBLIC_ID: 'k7p2q9', LANGUAGE: 'es' }
const example = computed(() => `${fillUserPrefix(template.value, EXAMPLE_MEMBER)}/settings`)
</script>

<template>
  <FormField
    v-slot="{ id, describedBy, isInvalid }"
    required
    :label="translate('setup.userPath')"
    :hint="`${translate('setup.userPathHint')} ${translate('setup.userPathExamples')}`"
    :error="error"
  >
    <input
      :id="id"
      v-model.trim="template"
      class="input font-mono"
      autocapitalize="off"
      spellcheck="false"
      placeholder="/me/${USERNAME}/"
      :aria-invalid="isInvalid"
      :aria-describedby="describedBy"
    >
    <p
      class="hint"
      aria-live="polite"
    >
      {{ translate('setup.userPathExample', { path: example }) }}
    </p>
  </FormField>
</template>
