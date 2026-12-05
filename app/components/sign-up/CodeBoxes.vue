<script setup lang="ts">
import { VERIFICATION_CODE_LENGTH } from '#shared/constants/limits'

/**
 * A 6-digit code drawn as six boxes but typed in ONE ordinary field (digits only): paste, autofill from the
 * keyboard ("one-time-code"), deleting and screen readers all behave as in any text field.
 */
const code = defineModel<string>({ required: true })
const props = defineProps<{ id: string, describedby?: string, invalid?: boolean }>()
const input = ref<HTMLInputElement | null>(null)
const isFocused = ref(false)
const BOX_INDEXES = Array.from({ length: VERIFICATION_CODE_LENGTH }, (_unused, index) => index)
const activeIndex = computed(() => Math.min(code.value.length, VERIFICATION_CODE_LENGTH - 1))

/** Pasted text such as "Code: 123 456" keeps only its first six digits. */
function keepDigits(event: Event): void {
  const field = event.target as HTMLInputElement
  const digits = field.value.replace(/\D/g, '').slice(0, VERIFICATION_CODE_LENGTH)
  field.value = digits
  code.value = digits
}

function focusField(): void {
  input.value?.focus()
}

defineExpose({ focusField })
</script>

<template>
  <div
    class="code-boxes mx-auto w-full max-w-sm"
    @click="focusField"
  >
    <input
      :id="props.id"
      ref="input"
      :value="code"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      autocomplete="one-time-code"
      autocapitalize="off"
      spellcheck="false"
      required
      aria-required="true"
      :aria-invalid="invalid"
      :aria-describedby="describedby"
      @input="keepDigits"
      @focus="isFocused = true"
      @blur="isFocused = false"
    >
    <div
      class="code-box-row grid grid-cols-6 gap-1.5 sm:gap-2"
      aria-hidden="true"
    >
      <span
        v-for="index in BOX_INDEXES"
        :key="index"
        class="grid aspect-[4/5] place-items-center rounded-xl border-2 bg-surface text-2xl font-extrabold tabular-nums transition-colors sm:text-3xl"
        :class="[
          invalid ? 'border-bad' : code[index] ? 'border-primary' : 'border-line',
          isFocused && index === activeIndex ? 'ring-4 ring-primary/30' : '',
        ]"
      >{{ code[index] ?? '' }}</span>
    </div>
  </div>
</template>
