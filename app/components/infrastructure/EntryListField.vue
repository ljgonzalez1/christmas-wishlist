<script setup lang="ts">
import { useI18n } from '~/composables/i18n'

/**
 * A list edited one entry at a time: a field and a "+" button (or Enter) to add, a remove button per entry and a
 * "move up" one so the order can be chosen (the first entry may be special, e.g. the main address).
 */
const entries = defineModel<string[]>({ required: true })
const props = withDefaults(defineProps<{
  label: string
  hint?: string
  placeholder?: string
  error?: string
  /** The entry as stored, or null when it is not valid */
  normalize: (entry: string) => string | null
  invalidMessage: string
  firstLabel?: string
  suggestions?: string[]
  /** At least one entry is needed (asterisk), otherwise the list may stay empty ("optional") */
  required?: boolean
  /** The order matters (priority): each entry shows its position */
  numbered?: boolean
}>(), { hint: '', placeholder: '', error: '', firstLabel: '', suggestions: () => [], required: false, numbered: false })
const { translate } = useI18n()
const draft = ref('')
const draftError = ref('')
const ids = { input: useId(), hint: useId(), error: useId(), list: useId() }
const unusedSuggestions = computed(() => props.suggestions.filter(suggestion => !entries.value.includes(suggestion)))

function addEntry(value = draft.value): void {
  const normalized = props.normalize(value)
  if (!normalized) {
    draftError.value = props.invalidMessage
    return
  }
  draftError.value = ''
  if (!entries.value.includes(normalized)) entries.value = [...entries.value, normalized]
  draft.value = ''
}

function removeEntry(index: number): void {
  entries.value = entries.value.filter((_entry, position) => position !== index)
}

function moveEntryUp(index: number): void {
  if (index === 0) return
  const next = [...entries.value]
  const [moved] = next.splice(index, 1)
  if (moved !== undefined) next.splice(index - 1, 0, moved)
  entries.value = next
}
</script>

<template>
  <div class="grid gap-2">
    <label
      :for="ids.input"
      class="label"
    >{{ label }}<RequiredMark :is-required="props.required" /></label>
    <ul
      v-if="entries.length"
      :id="ids.list"
      class="grid gap-1.5"
    >
      <li
        v-for="(entry, index) in entries"
        :key="entry"
        class="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1.5"
      >
        <span
          v-if="numbered"
          class="w-5 shrink-0 text-right text-xs tabular-nums text-muted"
        >{{ index + 1 }}.</span>
        <code class="min-w-0 flex-1 truncate text-sm">{{ entry }}</code>
        <span
          v-if="index === 0 && firstLabel"
          class="chip text-xs"
        >{{ firstLabel }}</span>
        <button
          v-if="index > 0"
          type="button"
          class="btn btn-ghost btn-icon btn-sm"
          :aria-label="translate('setup.moveUp', { entry })"
          @click="moveEntryUp(index)"
        >
          <span aria-hidden="true">↑</span>
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-icon btn-sm"
          :aria-label="translate('setup.remove', { entry })"
          @click="removeEntry(index)"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </li>
    </ul>
    <div class="flex gap-2">
      <input
        :id="ids.input"
        v-model="draft"
        class="input min-w-0 flex-1 font-mono text-sm"
        autocapitalize="off"
        spellcheck="false"
        :placeholder="placeholder"
        :aria-invalid="!!draftError || !!error"
        :aria-describedby="[hint ? ids.hint : '', draftError || error ? ids.error : ''].filter(Boolean).join(' ') || undefined"
        @keydown.enter.prevent="addEntry()"
      >
      <button
        type="button"
        class="btn btn-primary btn-icon"
        :aria-label="translate('setup.add')"
        @click="addEntry()"
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
    <div
      v-if="unusedSuggestions.length"
      class="flex flex-wrap gap-1.5"
    >
      <button
        v-for="suggestion in unusedSuggestions"
        :key="suggestion"
        type="button"
        class="chip font-mono text-xs"
        @click="addEntry(suggestion)"
      >
        + {{ suggestion }}
      </button>
    </div>
    <p
      v-if="hint"
      :id="ids.hint"
      class="hint"
    >
      {{ hint }}
    </p>
    <FieldError
      :id="ids.error"
      :message="draftError || error"
    />
  </div>
</template>
