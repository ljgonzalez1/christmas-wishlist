<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/** A whole number of units between min and max, with − and + buttons (typing is clamped on change). */
const units = defineModel<number>({ required: true })
const props = defineProps<{ id: string, min: number, max: number, disabled?: boolean, describedby?: string, invalid?: boolean, label?: string }>()
const { translate } = useI18n()

function changeUnits(change: number): void {
  units.value = Math.min(props.max, Math.max(props.min, Math.round(Number(units.value) || props.min) + change))
}
</script>

<template>
  <div class="flex items-center gap-2">
    <button
      type="button"
      class="btn btn-ghost btn-sm shrink-0"
      :aria-label="translate('giftForm.quantityLess')"
      :disabled="disabled || units <= min"
      @click="changeUnits(-1)"
    >
      −
    </button>
    <div class="relative w-24 shrink-0">
      <span
        class="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm font-bold text-muted"
        aria-hidden="true"
      >x</span>
      <input
        :id="id"
        v-model.number="units"
        class="input pl-7 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        type="number"
        inputmode="numeric"
        :min="min"
        :max="max"
        required
        :disabled="disabled"
        :aria-describedby="describedby"
        :aria-label="label"
        :aria-invalid="invalid || undefined"
        @change="changeUnits(0)"
      >
    </div>
    <button
      type="button"
      class="btn btn-ghost btn-sm shrink-0"
      :aria-label="translate('giftForm.quantityMore')"
      :disabled="disabled || units >= max"
      @click="changeUnits(1)"
    >
      +
    </button>
  </div>
</template>
