<script setup lang="ts">
/** A path where a part of the site answers ("/" = the root of its addresses). */
const path = defineModel<string>({ required: true })
defineProps<{ label: string, hint: string, error?: string, placeholder?: string }>()
</script>

<template>
  <FormField
    v-slot="{ id, describedBy, isInvalid }"
    required
    :label="label"
    :hint="hint"
    :error="error"
  >
    <input
      :id="id"
      v-model.trim="path"
      class="input font-mono"
      autocapitalize="off"
      spellcheck="false"
      :placeholder="placeholder"
      :aria-invalid="isInvalid"
      :aria-describedby="describedBy"
    >
  </FormField>
</template>
