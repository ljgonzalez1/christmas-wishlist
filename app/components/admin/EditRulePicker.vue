<script setup lang="ts">
import type { EditRule } from '#shared/domain/gift-edit-rules'
import { useI18n } from '~/composables/i18n'

/** When one field may still change (always, while unreserved, never once saved). The control: ui/SegmentedChoice. */
const rule = defineModel<EditRule>({ required: true })
defineProps<{ label: string, choices: readonly EditRule[], hint?: string | null }>()
const { translate } = useI18n()
const describeRule = (option: EditRule): string => translate(`admin.settings.editRule.${option}`)
</script>

<template>
  <SegmentedChoice
    v-model="rule"
    :label="label"
    :options="choices"
    :describe="describeRule"
    :hint="hint"
    group-class="grid auto-cols-fr grid-flow-col"
  />
</template>
