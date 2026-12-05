<script setup lang="ts">
/** A labelled slider with its value next to it (disabled = greyed out, e.g. when the rule it belongs to is off). */
const props = withDefaults(defineProps<{
  modelValue: number
  label: string
  min: number
  max: number
  step?: number
  disabled?: boolean
  hint?: string
  /** How the value is printed (e.g. "12 characters") */
  format?: (value: number) => string
}>(), { step: 1, disabled: false, hint: '', format: undefined })
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const fieldId = useId()
const PERCENT = 100
const fillPercent = computed(() => ((props.modelValue - props.min) / Math.max(props.step, props.max - props.min)) * PERCENT)
const shownValue = computed(() => (props.format ? props.format(props.modelValue) : String(props.modelValue)))

function emitValue(event: Event): void {
  emit('update:modelValue', Number((event.target as HTMLInputElement).value))
}
</script>

<template>
  <div
    class="grid gap-0.5"
    :class="{ 'opacity-55': disabled }"
  >
    <div class="flex items-baseline justify-between gap-2">
      <label
        :for="fieldId"
        class="label mb-0"

        data-no-mark
      >{{ label }}</label>
      <output
        :for="fieldId"
        class="shrink-0 font-bold tabular-nums"
      >{{ shownValue }}</output>
    </div>
    <input
      :id="fieldId"
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      :disabled="disabled"
      class="ln-range w-full"
      :style="{ '--fill': `${fillPercent}%` }"
      :aria-describedby="hint ? `${fieldId}-hint` : undefined"
      @input="emitValue"
    >
    <p
      v-if="hint"
      :id="`${fieldId}-hint`"
      class="hint mt-0"
    >
      {{ hint }}
    </p>
  </div>
</template>
