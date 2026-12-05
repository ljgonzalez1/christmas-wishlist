<script setup lang="ts">
import type { ProfileDetailsValues } from '~/composables/profile-details'

/**
 * Phone (unless the page shows it elsewhere), birthday, clothing sizes, likes, dislikes and address. The values
 * object is edited in place.
 */
const props = defineProps<{ values: ProfileDetailsValues, errors: Record<string, string>, withoutPhone?: boolean }>()
const form = toRef(props, 'values')
</script>

<template>
  <div class="grid gap-3 sm:gap-4">
    <PhoneField
      v-if="!withoutPhone"
      v-model="form.phone"
      :error="errors.phone"
    />
    <BirthdayFields
      v-model:day="form.birthdayDay"
      v-model:month="form.birthdayMonth"
      :errors="errors"
    />
    <SizeFields :values="form" />
    <LikesFields
      v-model:likes="form.likes"
      v-model:dislikes="form.dislikes"
    />
    <ShippingFields
      v-model:address="form.address"
      v-model:is-shared="form.addressShared"
      :errors="errors"
    />
  </div>
</template>
