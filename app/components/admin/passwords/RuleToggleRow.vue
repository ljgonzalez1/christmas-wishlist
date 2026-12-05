<script setup lang="ts">
import type { ToggleRule } from '#shared/password/rule-config'
import { useI18n } from '~/composables/i18n'

/** A yes/no rule plus "tell people upfront" (greyed out while the rule is off). */
const props = defineProps<{ rule: ToggleRule, label: string }>()
const { translate } = useI18n()
const form = toRef(props, 'rule')
</script>

<template>
  <div class="grid gap-1.5">
    <SettingSwitch
      v-model="form.enabled"
      :label="label"
    />
    <SettingSwitch
      v-model="form.showUpfront"
      class="ml-4"
      :label="translate('admin.passwords.showUpfront')"
      :disabled="!form.enabled"
    />
  </div>
</template>
