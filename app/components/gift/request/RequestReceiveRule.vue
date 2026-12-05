<script setup lang="ts">
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import { SET_PICK_MAX, SET_UNITS_MAX } from '#shared/validation/gift-sets'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'
import type { ReceiveRule } from '~/utils/gift-request/draft'

/**
 * 16.14.0: "¿Cómo quieres recibirlo?" for a pack or one of its groups: all together (how many complete sets) or some
 * of its options (how many, and whether the same one may come again). Never in terms of logic: questions and answers.
 */
const props = withDefaults(defineProps<{ rule: ReceiveRule, isChooseAllowed?: boolean }>(), { isChooseAllowed: true })
const { translate } = useI18n()
const settings = useSiteSettings()
const fieldIds = { sets: useId(), picks: useId() }
const form = toRef(props, 'rule')
const isRepeatAsked = computed(() => form.value.mode === 'choose' && form.value.picks > 1 && isQuestionShown(settings.value.giftRequestModes, 'repetition'))
const modeCards = computed<ChoiceCard<ReceiveRule['mode']>[]>(() => [
  { value: 'all', title: translate('giftRequest.receiveAll') },
  { value: 'choose', title: translate('giftRequest.receiveChoose'), disabled: !props.isChooseAllowed },
])
const repeatCards = computed<ChoiceCard<boolean>[]>(() => [
  { value: true, title: translate('giftRequest.repeatYes') },
  { value: false, title: translate('giftRequest.repeatNo') },
])
</script>

<template>
  <RequestChoiceCards
    v-model="form.mode"
    :legend="translate('giftRequest.receiveLabel')"
    :cards="modeCards"
  />
  <div v-if="form.mode === 'all'">
    <label
      :for="fieldIds.sets"
      class="label"
    >{{ translate('giftRequest.setsLabel') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.sets"
      v-model="form.sets"
      :min="1"
      :max="SET_UNITS_MAX"
      :disabled="settings.quantityMode !== 'available'"
    />
  </div>
  <div v-else>
    <label
      :for="fieldIds.picks"
      class="label"
    >{{ translate('giftRequest.picksLabel') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.picks"
      v-model="form.picks"
      :min="1"
      :max="SET_PICK_MAX"
    />
  </div>
  <RequestChoiceCards
    v-if="isRepeatAsked"
    v-model="form.repeat"
    :legend="translate('giftRequest.repeatLabel')"
    :cards="repeatCards"
  />
</template>
