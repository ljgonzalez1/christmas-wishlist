<script setup lang="ts" generic="TValue extends string | boolean">
import type { ChoiceCard } from '~/utils/gift-request/choice-card'

/**
 * 16.14.0: one choice among a few as cards (a radio group): a picture or emoji, a title and what it means. Used by the
 * request's questions (what to ask for, how to receive it, repeating, essential or not).
 */

const choice = defineModel<TValue>({ required: true })
withDefaults(defineProps<{ legend: string, cards: ChoiceCard<TValue>[], columns?: 2 | 3, isRequired?: boolean, error?: string | null }>(), {
  columns: 2, isRequired: true, error: null,
})
const groupName = useId()
const errorId = useId()
const COLUMN_CLASSES = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' } as const
</script>

<template>
  <fieldset
    class="md:col-span-2"
    :aria-describedby="error ? errorId : undefined"
  >
    <legend class="label">
      {{ legend }}<RequiredMark :is-required="isRequired" />
    </legend>
    <div
      class="grid gap-2"
      :class="COLUMN_CLASSES[columns]"
    >
      <label
        v-for="card in cards"
        :key="String(card.value)"
        class="flex min-w-0 cursor-pointer items-start gap-3 rounded-2xl border-2 border-line p-3 transition-colors has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/10 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55"
      >
        <input
          v-model="choice"
          type="radio"
          :name="groupName"
          :value="card.value"
          :disabled="card.disabled"
          class="mt-1 size-5 shrink-0 accent-berry-600"
        >
        <span
          v-if="card.emoji"
          class="w-8 shrink-0 text-center text-2xl leading-none"
          aria-hidden="true"
        >{{ card.emoji }}</span>
        <span class="min-w-0">
          <span class="block font-bold">{{ card.title }}</span>
          <span
            v-if="card.hint"
            class="hint block"
          >{{ card.hint }}</span>
        </span>
      </label>
    </div>
    <FieldError
      :id="errorId"
      :message="error ?? undefined"
    />
  </fieldset>
</template>
