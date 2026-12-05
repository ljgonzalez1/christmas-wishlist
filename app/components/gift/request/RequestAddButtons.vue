<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import { useI18n } from '~/composables/i18n'

/**
 * 16.14.0: what can be added to a pack or to one of its groups (the kind is chosen right here, every time): a gift, a
 * gift card, money (once per container: disabled while there is one, again possible once it is taken out) and, in the
 * pack itself, a group.
 */
defineProps<{ canAddMoney: boolean, canAddGroup: boolean }>()
const emit = defineEmits<{ add: [kind: GiftKind], addGroup: [] }>()
const { translate } = useI18n()
const moneyHintId = useId()
</script>

<template>
  <div class="grid gap-1.5">
    <p class="text-sm font-semibold">
      {{ translate('giftRequest.add') }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="emit('add', 'item')"
      >
        <span aria-hidden="true">🎁 </span>+ {{ translate('giftRequest.addItem') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="emit('add', 'giftcard')"
      >
        <span aria-hidden="true">💳 </span>+ {{ translate('giftRequest.addCard') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="!canAddMoney"
        :aria-describedby="canAddMoney ? undefined : moneyHintId"
        @click="emit('add', 'money')"
      >
        <span aria-hidden="true">💵 </span>+ {{ translate('giftRequest.addMoney') }}
      </button>
      <button
        v-if="canAddGroup"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="emit('addGroup')"
      >
        <span aria-hidden="true">🗂️ </span>+ {{ translate('giftRequest.addGroup') }}
      </button>
    </div>
    <p
      v-if="!canAddMoney"
      :id="moneyHintId"
      class="hint"
    >
      {{ translate('giftRequest.moneyTaken') }}
    </p>
  </div>
</template>
