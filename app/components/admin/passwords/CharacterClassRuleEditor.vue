<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { PASSWORDS } from '#shared/config/passwords'
import type { CharacterClassId } from '#shared/password/characters'
import type { CharacterClassRule } from '#shared/password/rule-config'
import { useI18n } from '~/composables/i18n'

/**
 * One character class: required or not, how many, at least two different, not all together, told upfront.
 * Options that cannot apply are greyed out (not required → everything; a minimum of 1 → "different"/"apart").
 */
const props = defineProps<{ classId: CharacterClassId, rule: CharacterClassRule }>()
const { translate } = useI18n()
const form = toRef(props, 'rule')
const SLIDER_MAX = TUNING.passwordClassEditor.SLIDER_MAX
const isPluralDisabled = computed(() => !form.value.required || form.value.minimum < 2)
</script>

<template>
  <fieldset class="glass-soft p-2.5 sm:p-3">
    <legend class="px-1 font-bold">
      {{ translate(`admin.passwords.classTitle.${classId}`) }}
    </legend>
    <div class="grid gap-2">
      <SettingSwitch
        v-model="form.required"
        :label="translate('admin.passwords.classRequired')"
      />
      <RangeField
        v-model="form.minimum"
        :label="translate('admin.passwords.minimum')"
        :min="1"
        :max="Math.min(SLIDER_MAX, PASSWORDS.classMinimumMax)"
        :disabled="!form.required"
      />
      <SettingSwitch
        v-model="form.requireDistinct"
        :label="translate('admin.passwords.requireDistinct')"
        :hint="translate('admin.passwords.onlyFromTwo')"
        :disabled="isPluralDisabled"
      />
      <SettingSwitch
        v-model="form.requireSeparated"
        :label="translate('admin.passwords.requireSeparated')"
        :hint="translate('admin.passwords.requireSeparatedHint')"
        :disabled="isPluralDisabled"
      />
      <SettingSwitch
        v-model="form.showUpfront"
        :label="translate('admin.passwords.showUpfront')"
        :disabled="!form.required"
      />
    </div>
  </fieldset>
</template>
