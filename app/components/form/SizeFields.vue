<script setup lang="ts">
import type { ProfileDetailsValues } from '~/composables/profile-details'
import { useI18n } from '~/composables/i18n'

/** Clothing sizes, with the country's usual sizes as suggestions. The values object is edited in place. */
const props = withDefaults(defineProps<{ values: ProfileDetailsValues, isRequired?: boolean }>(), { isRequired: false })
const { translate, siteLocaleProfile } = useI18n()
const form = toRef(props, 'values')
const fieldIds = { shirt: useId(), pants: useId(), shoes: useId(), shirtSizes: useId(), pantsSizes: useId(), shoeSizes: useId() }
const sizeFields = computed(() => [
  { key: 'shirtSize', id: fieldIds.shirt, listId: fieldIds.shirtSizes, label: translate('settings.shirt'), suggestions: siteLocaleProfile.value.sizes.shirt },
  { key: 'pantsSize', id: fieldIds.pants, listId: fieldIds.pantsSizes, label: translate('settings.pants'), suggestions: siteLocaleProfile.value.sizes.pants },
  { key: 'shoeSize', id: fieldIds.shoes, listId: fieldIds.shoeSizes, label: translate('settings.shoes'), suggestions: siteLocaleProfile.value.sizes.shoes },
] as const)
</script>

<template>
  <div class="grid grid-cols-1 gap-2 min-[30rem]:grid-cols-3 min-[30rem]:items-end sm:gap-3">
    <div
      v-for="sizeField in sizeFields"
      :key="sizeField.key"
      class="min-w-0"
    >
      <label
        :for="sizeField.id"
        class="label"
      >{{ sizeField.label }}<RequiredMark :is-required="isRequired" /></label>
      <input
        :id="sizeField.id"
        v-model="form[sizeField.key]"
        class="input"
        maxlength="20"
        autocomplete="off"
        :list="sizeField.listId"
      >
      <datalist :id="sizeField.listId">
        <option
          v-for="size in sizeField.suggestions"
          :key="size"
          :value="size"
        />
      </datalist>
    </div>
  </div>
</template>
