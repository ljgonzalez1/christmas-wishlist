<script setup lang="ts">
import type { Address } from '#shared/domain/address'
import { useI18n } from '~/composables/i18n'

/** The shipping address and whether the other members may see it. */
const address = defineModel<Address | null>('address', { required: true })
const isShared = defineModel<boolean>('isShared', { required: true })
withDefaults(defineProps<{ errors: Record<string, string>, isRequired?: boolean }>(), { isRequired: false })
const { translate } = useI18n()
const checkboxId = useId()
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <AddressFields
      v-model="address"
      :errors="errors"
      :is-required="isRequired"
    />
    <label
      :for="checkboxId"
      class="flex items-start gap-2 font-semibold"
    >
      <input
        :id="checkboxId"
        v-model="isShared"
        type="checkbox"
        class="mt-1 size-5 accent-berry-600"
      >
      <span class="min-w-0">{{ translate('address.shared') }}</span>
    </label>
  </div>
</template>
