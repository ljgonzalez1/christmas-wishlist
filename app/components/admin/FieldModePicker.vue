<script setup lang="ts">
import { FIELD_MODES, type FieldMode } from '#shared/domain/gift-fields'
import { useI18n } from '~/composables/i18n'

/**
 * Hidden, optional, recommended (16.9.0) or required for one field. 16.10.1: the control goes under the field's name
 * when there is no room (four in a row, or two by two on the narrowest phones). The control: ui/SegmentedChoice.
 */
const mode = defineModel<FieldMode>({ required: true })
const props = withDefaults(defineProps<{ label: string, isLocked?: boolean, hint?: string | null, modes?: readonly FieldMode[] }>(), {
  hint: null, modes: () => FIELD_MODES,
})
const { translate } = useI18n()
/** 16.14.0: a question answered by a choice is only shown or hidden ("Visible" instead of "Optional") */
const isOnOff = computed(() => props.modes.length === 2 && props.modes.includes('off'))
const describeMode = (option: FieldMode): string => translate(isOnOff.value && option !== 'off' ? 'admin.settings.fieldModeShown' : `admin.settings.fieldMode.${option}`)
const GROUP_CLASSES: Record<number, string> = {
  2: 'grid grid-cols-2',
  3: 'grid grid-cols-3',
  4: 'grid grid-cols-2 @min-[18.75rem]:grid-cols-[repeat(4,auto)]',
}
</script>

<template>
  <SegmentedChoice
    v-model="mode"
    :label="label"
    :options="modes"
    :describe="describeMode"
    :is-locked="isLocked"
    :hint="hint"
    :group-class="GROUP_CLASSES[modes.length] ?? GROUP_CLASSES[4]!"
  />
</template>
