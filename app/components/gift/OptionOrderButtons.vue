<script setup lang="ts">
import { faChevronDown, faChevronUp } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from '~/composables/i18n'

/** Up and down for one option of the owner's group (16.6.1): the order whoever gives sees. */
defineProps<{ name: string, isFirst: boolean, isLast: boolean, disabled: boolean }>()
const emit = defineEmits<{ move: [step: -1 | 1] }>()
const { translate } = useI18n()
</script>

<template>
  <span class="flex shrink-0 flex-col gap-1">
    <button
      type="button"
      class="btn btn-ghost btn-sm size-8 min-h-8 p-0"
      :disabled="disabled || isFirst"
      :aria-label="translate('groups.moveUp', { name })"
      :title="translate('groups.moveUp', { name })"
      @click="emit('move', -1)"
    >
      <FaIcon :icon="faChevronUp" />
    </button>
    <button
      type="button"
      class="btn btn-ghost btn-sm size-8 min-h-8 p-0"
      :disabled="disabled || isLast"
      :aria-label="translate('groups.moveDown', { name })"
      :title="translate('groups.moveDown', { name })"
      @click="emit('move', 1)"
    >
      <FaIcon :icon="faChevronDown" />
    </button>
  </span>
</template>
