<script setup lang="ts">
import { GIFT_KINDS, type GiftKind } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/**
 * A gift, money or a gift card: chosen when the gift is created (locked afterwards, and when adding an option to a
 * group: options are of the kind of the group's first one, never money). `lockedHint` says why when it is not saved.
 */
const props = withDefaults(defineProps<{ modelValue: GiftKind, isLocked: boolean, lockedHint?: string | null }>(), { lockedHint: null })
const emit = defineEmits<{ 'update:modelValue': [kind: GiftKind] }>()
const { translate } = useI18n()
const hintId = useId()
const groupName = useId()
const LABELS = {
  item: { title: 'giftForm.kindItem', hint: 'giftForm.kindItemHint' },
  money: { title: 'giftForm.kindMoney', hint: 'giftForm.kindMoneyHint' },
  giftcard: { title: 'giftForm.kindGiftcard', hint: 'giftForm.kindGiftcardHint' },
} as const satisfies Record<GiftKind, { title: string, hint: string }>
</script>

<template>
  <fieldset
    class="md:col-span-2"
    :aria-describedby="isLocked ? hintId : undefined"
  >
    <legend class="label">
      {{ translate('giftForm.kindLabel') }}
    </legend>
    <div class="grid gap-2">
      <div
        class="grid gap-2 sm:grid-cols-3"
        role="radiogroup"
      >
        <label
          v-for="option in GIFT_KINDS"
          :key="option"
          class="flex cursor-pointer gap-3 rounded-2xl border-2 p-3 transition-colors has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/10 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70"
        >
          <input
            type="radio"
            :name="groupName"
            :value="option"
            :checked="props.modelValue === option"
            :disabled="isLocked"
            class="mt-1 size-5 shrink-0 accent-berry-600"
            @change="emit('update:modelValue', option)"
          >
          <span class="min-w-0">
            <span class="block font-bold">{{ translate(LABELS[option].title) }}</span>
            <span class="hint block">{{ translate(LABELS[option].hint) }}</span>
          </span>
        </label>
      </div>
      <p
        v-if="isLocked"
        :id="hintId"
        class="hint"
      >
        {{ lockedHint ?? translate('giftForm.kindLocked') }}
      </p>
    </div>
  </fieldset>
</template>
