<script setup lang="ts">
/** Accessible on/off switch (button role="switch") with a label and an optional hint. */
const props = defineProps<{ modelValue: boolean, label: string, hint?: string, disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const switchId = useId()
</script>

<template>
  <div class="glass-soft flex items-start gap-3 p-3">
    <button
      :id="switchId"
      type="button"
      role="switch"
      :aria-checked="props.modelValue"
      :aria-describedby="hint ? `${switchId}-hint` : undefined"
      :disabled="disabled"
      class="ln-switch mt-0.5 shrink-0"
      :class="{ 'is-on': props.modelValue }"
      @click="emit('update:modelValue', !props.modelValue)"
    >
      <span class="sr-only">{{ label }}</span>
      <span
        class="ln-switch-knob"
        aria-hidden="true"
      />
    </button>
    <label
      :for="switchId"
      class="min-w-0 cursor-pointer"
    >
      <span class="block font-semibold">{{ label }}</span>
      <span
        v-if="hint"
        :id="`${switchId}-hint`"
        class="block text-sm text-muted"
      >{{ hint }}</span>
    </label>
  </div>
</template>
