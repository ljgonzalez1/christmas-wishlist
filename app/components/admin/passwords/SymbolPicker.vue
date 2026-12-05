<script setup lang="ts">
import { normalizeAllowedSymbols, SYMBOL_CATALOG } from '#shared/password/characters'
import { useI18n } from '~/composables/i18n'

/** One checkbox per symbol (the space has a name). Members never see this list; only a refused symbol is named. */
const props = defineProps<{ modelValue: string, disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { translate } = useI18n()
const symbols = Array.from(SYMBOL_CATALOG)
const allowed = computed(() => new Set(Array.from(props.modelValue)))

function toggleSymbol(symbol: string): void {
  const next = new Set(allowed.value)
  if (next.has(symbol)) next.delete(symbol)
  else next.add(symbol)
  emit('update:modelValue', normalizeAllowedSymbols([...next].join('')))
}

function selectAll(isSelected: boolean): void {
  emit('update:modelValue', isSelected ? SYMBOL_CATALOG : '')
}
</script>

<template>
  <fieldset
    class="glass-soft p-2.5 sm:p-3"
    :disabled="disabled"
    :class="{ 'opacity-55': disabled }"
  >
    <legend class="px-1 font-bold">
      {{ translate('admin.passwords.symbolsTitle') }}
    </legend>
    <div class="grid gap-2">
      <p class="text-sm text-muted">
        {{ translate('admin.passwords.symbolsLead', { count: allowed.size }) }}
      </p>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
        <label
          v-for="symbol in symbols"
          :key="symbol"
          class="flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-line-soft bg-field px-1 font-mono text-lg"
          :class="allowed.has(symbol) ? 'border-pine-500 bg-pine-500/15' : 'opacity-70'"
        >
          <input
            type="checkbox"
            class="sr-only"
            :checked="allowed.has(symbol)"
            @change="toggleSymbol(symbol)"
          >
          <span :aria-label="symbol === ' ' ? translate('admin.passwords.space') : symbol">{{ symbol === ' ' ? '␣' : symbol }}</span>
        </label>
      </div>
      <div class="actions">
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="selectAll(true)"
        >
          {{ translate('admin.passwords.symbolsAll') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="selectAll(false)"
        >
          {{ translate('admin.passwords.symbolsNone') }}
        </button>
      </div>
    </div>
  </fieldset>
</template>
