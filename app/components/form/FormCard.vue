<script setup lang="ts">
/** A card that is a form on its own: heading, optional lead, the fields, and its save button with the form error. */
withDefaults(defineProps<{ title: string, lead?: string, error?: string, isSaving: boolean }>(), { lead: '', error: '' })
const emit = defineEmits<{ submit: [] }>()
</script>

<template>
  <form
    method="post"
    class="card grid gap-4"
    novalidate
    @submit.prevent="emit('submit')"
  >
    <div>
      <h2 class="title-display text-fluid-h3">
        {{ title }}
      </h2>
      <p
        v-if="lead"
        class="hint"
      >
        {{ lead }}
      </p>
    </div>
    <slot />
    <SaveFooter
      :error="error"
      :is-saving="isSaving"
    />
  </form>
</template>
