<script setup lang="ts">
import { GIFT_KINDS, type GiftKind } from '#shared/constants/statuses'
import { GIFT_FIELDS_BY_KIND, type FieldMode, type GiftField, type GiftFieldModes } from '#shared/domain/gift-fields'
import { useI18n } from '~/composables/i18n'

/**
 * Hidden, optional, recommended or required for every field of each kind of gift, one kind at a time (16.10.1: tabs
 * instead of three narrow columns). The maximum of money and gift cards is always required (shown locked). Changing a
 * mode never breaks what is already saved.
 */
const props = defineProps<{ modes: GiftFieldModes }>()
const { translate } = useI18n()
const form = toRef(props, 'modes')
const ALWAYS_REQUIRED = 'required' as const
const activeKind = ref<GiftKind>('item')
const kindOptions = computed(() => GIFT_KINDS.map(kind => ({ value: kind, label: translate(`admin.settings.kindTitle.${kind}`) })))

function describeField(kind: GiftKind, field: GiftField): string {
  return kind === 'giftcard' && field === 'link' ? translate('admin.settings.giftcardLink') : translate(`admin.settings.giftField.${field}`)
}

function readKindModes(kind: GiftKind): Record<GiftField, FieldMode> {
  return form.value[kind] as Record<GiftField, FieldMode>
}
</script>

<template>
  <div class="grid gap-3">
    <SegmentedTabs
      v-model="activeKind"
      :options="kindOptions"
    />
    <fieldset class="glass-soft px-3 py-1 sm:px-4">
      <legend class="sr-only">
        {{ translate(`admin.settings.kindTitle.${activeKind}`) }}
      </legend>
      <div class="grid divide-y divide-line/60">
        <FieldModePicker
          v-for="field in GIFT_FIELDS_BY_KIND[activeKind]"
          :key="`${activeKind}-${field}`"
          v-model="readKindModes(activeKind)[field]"
          :label="describeField(activeKind, field)"
        />
        <FieldModePicker
          v-if="activeKind !== 'item'"
          :model-value="ALWAYS_REQUIRED"
          :label="translate('admin.settings.amountMaxLocked')"
          is-locked
        />
      </div>
    </fieldset>
  </div>
</template>
