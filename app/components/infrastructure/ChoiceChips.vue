<script setup lang="ts" generic="TValue extends string">
/** A short single choice shown as chips (radio buttons inside, so it is a real radio group). */
const selected = defineModel<TValue>({ required: true })
defineProps<{ label: string, options: { value: TValue, label: string }[] }>()
const legendId = useId()
</script>

<template>
  <fieldset
    :aria-labelledby="legendId"
  >
    <legend
      :id="legendId"
      class="label"
    >
      {{ label }}
    </legend>
    <div class="grid gap-2">
      <div class="flex flex-wrap gap-2">
        <label
          v-for="option in options"
          :key="option.value"
          class="chip cursor-pointer has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/15"
        >
          <input
            v-model="selected"
            type="radio"
            :value="option.value"
            class="accent-berry-600"
          >
          {{ option.label }}
        </label>
      </div>
    </div>
  </fieldset>
</template>
