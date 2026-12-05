<script setup lang="ts">
import { BUCKET_ROLES, type BucketRole, type StorageBuckets } from '#shared/contracts/infrastructure'
import { useI18n } from '~/composables/i18n'

/**
 * The four buckets by what they hold. `fixedRoles` are shown but not editable (the setup: the system files' bucket
 * comes from .env; the panel: all four, fixed since the setup).
 */
const props = withDefaults(defineProps<{
  values: StorageBuckets
  errors?: Record<string, string>
  fixedRoles?: readonly BucketRole[]
}>(), { errors: () => ({}), fixedRoles: () => [] })
const buckets = toRef(props, 'values')
const { translate } = useI18n()
const isFixed = (role: BucketRole): boolean => props.fixedRoles.includes(role)
</script>

<template>
  <fieldset class="grid gap-3 sm:grid-cols-2">
    <legend class="label mb-1">
      {{ translate('setup.buckets') }}
    </legend>
    <p class="hint sm:col-span-2">
      {{ translate('setup.bucketsHint') }}
    </p>
    <FormField
      v-for="role in BUCKET_ROLES"
      :key="role"
      v-slot="{ id, describedBy, isInvalid }"
      :required="!isFixed(role)"
      :label="isFixed(role) ? `${translate(`setup.bucketRoles.${role}`)} · ${translate('setup.bucketFixed')}` : translate(`setup.bucketRoles.${role}`)"
      :error="errors[`buckets.${role}`]"
    >
      <input
        :id="id"
        v-model.trim="buckets[role]"
        class="input font-mono"
        :class="isFixed(role) ? 'cursor-default bg-transparent text-muted' : ''"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        :readonly="isFixed(role)"
        :aria-readonly="isFixed(role)"
        :aria-invalid="isInvalid"
        :aria-describedby="describedBy"
      >
    </FormField>
  </fieldset>
</template>
