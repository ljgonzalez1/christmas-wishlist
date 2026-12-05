<script setup lang="ts">
/**
 * A labelled field: the label (with the asterisk when `required`, "(optional)" when `optional`), the control (the
 * slot gets the id, the described-by list, the invalid and required flags to wire it), an optional hint and the
 * error, linked for assistive technology. Every data-entry field says one or the other; filters say neither.
 */
const props = withDefaults(defineProps<{ label: string, hint?: string, error?: string, required?: boolean, optional?: boolean }>(), {
  hint: '',
  error: '',
  required: false,
  optional: false,
})
const fieldId = useId()
const describedBy = computed(() => [props.hint ? `${fieldId}-hint` : '', props.error ? `${fieldId}-error` : ''].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div>
    <label
      :for="fieldId"
      class="label"
    >{{ label }}<RequiredMark
      v-if="required || optional"
      :is-required="required"
    /></label>
    <slot
      :id="fieldId"
      :described-by="describedBy"
      :is-invalid="!!error"
      :is-required="required"
    />
    <p
      v-if="hint"
      :id="`${fieldId}-hint`"
      class="hint"
    >
      {{ hint }}
    </p>
    <FieldError
      :id="`${fieldId}-error`"
      :message="error"
    />
  </div>
</template>
