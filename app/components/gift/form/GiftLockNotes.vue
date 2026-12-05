<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import type { EditField } from '#shared/domain/gift-edit-rules'
import { useI18n } from '~/composables/i18n'

/**
 * Why some fields of the gift form are locked (16.5): fixed by the admin once the gift is saved, or kept because
 * somebody took it. While creating, which fields will not change after saving.
 */
const props = defineProps<{ isClaimed: boolean, isFixed: boolean, fixedOnceSaved: readonly EditField[], kind: GiftKind }>()
const { translate } = useI18n()
const fixedLabels = computed(() => props.fixedOnceSaved
  .map(field => (props.kind === 'giftcard' && field === 'store' ? translate('admin.settings.giftField.store') : translate(`giftForm.editField.${field}`)))
  .join(', '))
</script>

<template>
  <p
    v-if="isFixed || isClaimed"
    class="glass-soft grid gap-1 border-gold-400/40 bg-gold-300/10 p-3 text-sm font-semibold md:col-span-2"
    role="note"
  >
    <span v-if="isClaimed">{{ translate('errors.giftClaimedLocked') }}</span>
    <span v-if="isFixed">{{ translate('giftForm.fixedNote') }}</span>
  </p>
  <p
    v-else-if="fixedOnceSaved.length"
    class="hint md:col-span-2"
    role="note"
  >
    🔒 {{ translate('giftForm.fixedOnceSaved', { fields: fixedLabels }) }}
  </p>
</template>
