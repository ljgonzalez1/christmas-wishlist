<script setup lang="ts" generic="TOption extends string">
/**
 * One choice among a few, as a radio group shown as a segmented control (16.13.1: the common part of the admin's
 * field mode and edit rule pickers). Its words never break; the name and the control share one line when there is
 * room. The wrappers give the options, their words and the control's own grid.
 */
const choice = defineModel<TOption>({ required: true })
defineProps<{
  label: string
  options: readonly TOption[]
  describe: (option: TOption) => string
  hint?: string | null
  isLocked?: boolean
  /** The control's grid classes (how the options wrap on narrow screens) */
  groupClass: string
}>()
const labelId = useId()
const hintId = useId()
const groupName = useId()
</script>

<template>
  <div class="@container grid gap-1.5 py-2 sm:flex sm:items-center sm:justify-between sm:gap-3">
    <span class="grid min-w-0">
      <span
        :id="labelId"
        class="text-sm font-semibold"
      >{{ label }}</span>
      <span
        v-if="hint"
        :id="hintId"
        class="text-xs text-muted"
      >{{ hint }}</span>
    </span>
    <div
      role="radiogroup"
      :aria-labelledby="labelId"
      :aria-describedby="hint ? hintId : undefined"
      class="overflow-hidden rounded-xl border-2 border-line sm:inline-flex sm:shrink-0"
      :class="[groupClass, { 'opacity-60': isLocked }]"
    >
      <label
        v-for="option in options"
        :key="option"
        class="cursor-pointer whitespace-nowrap px-1.5 py-1.5 text-center text-xs font-bold hyphens-none transition-colors has-[:checked]:bg-berry-600 has-[:checked]:text-white has-[:disabled]:cursor-not-allowed has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold-400 sm:px-3 sm:py-1 sm:text-sm"
      >
        <input
          v-model="choice"
          type="radio"
          class="sr-only"
          :name="groupName"
          :value="option"
          :disabled="isLocked"
        >{{ describe(option) }}
      </label>
    </div>
  </div>
</template>
