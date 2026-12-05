<script setup lang="ts">
import { GIFT_KINDS, type GiftKind } from '#shared/constants/statuses'
import { DEFAULT_GIFT_EDIT_RULES, EDIT_FIELDS_BY_KIND, listEditRuleChoices, type EditField, type EditRule, type GiftEditRules } from '#shared/domain/gift-edit-rules'
import { useI18n } from '~/composables/i18n'

/**
 * For each field of each kind of gift, when its owner may still change it (16.5): always (even after somebody reserved
 * it), while nobody reserved it, or never once saved; one kind at a time (16.10.1). The server enforces it; gifts
 * already saved stay as they are.
 */
const props = defineProps<{ rules: GiftEditRules }>()
const { translate } = useI18n()
const form = toRef(props, 'rules')
const activeKind = ref<GiftKind>('item')
const kindOptions = computed(() => GIFT_KINDS.map(kind => ({ value: kind, label: translate(`admin.settings.kindTitle.${kind}`) })))
const HINTS: Partial<Record<EditField, 'admin.settings.editRulesGroupHint' | 'admin.settings.editRulesAmountsHint'>> = {
  group: 'admin.settings.editRulesGroupHint',
  amounts: 'admin.settings.editRulesAmountsHint',
}

function describeField(kind: GiftKind, field: EditField): string {
  return kind === 'giftcard' && field === 'store' ? translate('admin.settings.giftField.store') : translate(`giftForm.editField.${field}`)
}

function readKindRules(kind: GiftKind): Record<EditField, EditRule> {
  return form.value[kind] as Record<EditField, EditRule>
}

function describeHint(field: EditField): string | null {
  const key = HINTS[field]
  return key ? translate(key) : null
}

/** Back to the rule of 16.1–16.4 for every kind (applied when the settings are saved). */
function restoreDefaults(): void {
  for (const kind of GIFT_KINDS) Object.assign(form.value[kind], structuredClone(DEFAULT_GIFT_EDIT_RULES[kind]))
}
</script>

<template>
  <div class="grid gap-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <SegmentedTabs
        v-model="activeKind"
        :options="kindOptions"
      />
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        @click="restoreDefaults"
      >
        {{ translate('admin.settings.editRulesReset') }}
      </button>
    </div>
    <fieldset class="glass-soft px-3 py-1 sm:px-4">
      <legend class="sr-only">
        {{ translate(`admin.settings.kindTitle.${activeKind}`) }}
      </legend>
      <div class="grid divide-y divide-line/60">
        <EditRulePicker
          v-for="field in EDIT_FIELDS_BY_KIND[activeKind]"
          :key="`${activeKind}-${field}`"
          v-model="readKindRules(activeKind)[field]"
          :label="describeField(activeKind, field)"
          :choices="listEditRuleChoices(field)"
          :hint="describeHint(field)"
        />
      </div>
    </fieldset>
  </div>
</template>
