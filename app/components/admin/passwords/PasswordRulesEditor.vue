<script setup lang="ts">
import { TUNING } from '#shared/config/tuning'
import { PASSWORDS } from '#shared/config/passwords'
import { CHARACTER_CLASS_IDS, PASSWORD_MAX_LENGTH } from '#shared/password/characters'
import { listPasswordRequirements } from '#shared/password/requirements'
import { findRuleContradictions, type PasswordRules } from '#shared/password/rule-config'
import { useI18n } from '~/composables/i18n'

/** The members' rules as quantities and switches, with a live preview of the simplified list members will read. */
const props = defineProps<{ rules: PasswordRules }>()
const { translate } = useI18n()
const form = toRef(props, 'rules')
const LENGTH_SLIDER_MAX = TUNING.appComponentsAdminPasswordsPasswordRulesEditor.LENGTH_SLIDER_MAX
const previewLines = computed(() => listPasswordRequirements(props.rules)
  .filter(requirement => !requirement.isHiddenUntilFailed)
  .map(requirement => translate(requirement.message.key, requirement.message.params)))
const contradictions = computed(() => findRuleContradictions(props.rules))
const formatCharacters = (count: number): string => translate('admin.passwords.characters', { count })

watch(() => form.value.length.minimum, (minimum) => {
  if (form.value.length.maximum < minimum) form.value.length.maximum = minimum
})
</script>

<template>
  <section class="grid gap-3">
    <h3 class="font-bold">
      {{ translate('admin.passwords.rulesTitle') }}
    </h3>
    <fieldset class="glass-soft p-2.5 sm:p-3">
      <legend class="px-1 font-bold">
        {{ translate('admin.passwords.lengthTitle') }}
      </legend>
      <div class="grid gap-2">
        <RangeField
          v-model="form.length.minimum"
          :label="translate('admin.passwords.lengthMinimum')"
          :min="1"
          :max="Math.min(LENGTH_SLIDER_MAX, PASSWORDS.lengthMinimumMax)"
          :format="formatCharacters"
        />
        <RangeField
          v-model="form.length.maximum"
          :label="translate('admin.passwords.lengthMaximum')"
          :min="form.length.minimum"
          :max="PASSWORD_MAX_LENGTH"
          :format="formatCharacters"
        />
        <SettingSwitch
          v-model="form.length.showUpfront"
          :label="translate('admin.passwords.showUpfront')"
        />
      </div>
    </fieldset>
    <div class="grid gap-2 sm:grid-cols-2">
      <CharacterClassRuleEditor
        v-for="classId in CHARACTER_CLASS_IDS"
        :key="classId"
        :class-id="classId"
        :rule="form.classes[classId]"
      />
    </div>
    <SettingSwitch
      v-model="form.onlyAcceptedCharacters"
      :label="translate('admin.passwords.onlyAcceptedCharacters')"
      :hint="translate('admin.passwords.onlyAcceptedHint')"
    />
    <SymbolPicker v-model="form.allowedSymbols" />
    <fieldset class="glass-soft p-2.5 sm:p-3">
      <legend class="px-1 font-bold">
        {{ translate('admin.passwords.otherRules') }}
      </legend>
      <div class="grid gap-2">
        <RuleToggleRow
          :rule="form.noSymbolAtEdges"
          :label="translate('admin.passwords.noSymbolAtEdges')"
        />
        <RuleToggleRow
          :rule="form.noUppercaseFirst"
          :label="translate('admin.passwords.noUppercaseFirst')"
        />
        <RuleToggleRow
          :rule="form.notEmail"
          :label="translate('admin.passwords.notEmail')"
        />
      </div>
    </fieldset>
    <ul
      v-if="contradictions.length"
      class="grid gap-1"
      role="alert"
    >
      <li
        v-for="contradiction in contradictions"
        :key="contradiction"
        class="field-error mt-0"
      >
        {{ translate(`admin.passwords.contradiction.${contradiction}`) }}
      </li>
    </ul>
    <div class="glass-soft grid gap-1.5 p-2.5 sm:p-3">
      <p class="font-bold">
        {{ translate('admin.passwords.previewTitle') }}
      </p>
      <p class="text-sm text-muted">
        {{ translate('admin.passwords.previewLead') }}
      </p>
      <ul
        v-if="previewLines.length"
        class="list-inside list-disc text-sm"
      >
        <li
          v-for="line in previewLines"
          :key="line"
        >
          {{ line }}
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ translate('admin.passwords.previewEmpty') }}
      </p>
    </div>
  </section>
</template>
