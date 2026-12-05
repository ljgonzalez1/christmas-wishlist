<script setup lang="ts">
import type { GiftGroupSummary } from '#shared/contracts/gift'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import { MAX_GIFT_QUANTITY } from '#shared/domain/gift-units'
import type { GiftRequestState } from '~/composables/gift-request'
import { useI18n } from '~/composables/i18n'
import { useGiftGroupService } from '~/composables/services'
import { useSiteSettings } from '~/composables/site-settings'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'

/**
 * 16.14.0: the group the options belong to (its name and units in one screen): a new group by name or one of the
 * owner's groups of options; how many in total; with several, whether the same option may come again (a group of
 * options; without repetition, a pack asking for that many options, each once) and whether each giver may give some.
 */
const props = defineProps<{ state: GiftRequestState, error: string | null }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const groupService = useGiftGroupService()
const options = toRef(props.state.draft, 'options')
const groups = ref<GiftGroupSummary[]>([])
const fieldIds = { name: useId(), existing: useId(), total: useId() }
const isRepeatAsked = computed(() => options.value.choice === 'new' && options.value.total > 1 && isQuestionShown(settings.value.giftRequestModes, 'repetition'))
const isPartialAsked = computed(() => options.value.total > 1 && options.value.repeat && settings.value.quantityMode === 'available')

onMounted(async () => {
  groups.value = (await groupService.listOwnGroups().catch(() => ({ items: [] }))).items.filter(group => group.kind === 'options')
})

watch(() => options.value.groupId, (groupId) => {
  const group = groups.value.find(candidate => candidate.id === groupId)
  if (!group || options.value.choice !== 'existing') return
  Object.assign(options.value, { total: group.quantity, partialOk: group.partialOk, repeat: true })
})

const choiceCards = computed<ChoiceCard<'new' | 'existing'>[]>(() => [
  { value: 'new', title: translate('groups.newGroup') },
  { value: 'existing', title: translate('groups.existingGroup'), disabled: !groups.value.length },
])
const repeatCards = computed<ChoiceCard<boolean>[]>(() => [
  { value: true, title: translate('giftRequest.repeatYes') },
  { value: false, title: translate('giftRequest.repeatNo') },
])
const partialCards = computed<ChoiceCard<boolean>[]>(() => [
  { value: true, title: translate('giftForm.partialSome'), hint: translate('groups.partialSomeHint') },
  { value: false, title: translate('giftForm.partialAll'), hint: translate('groups.partialAllHint') },
])
</script>

<template>
  <RequestChoiceCards
    v-model="options.choice"
    :legend="translate('giftRequest.step.optionsGroup')"
    :cards="choiceCards"
  />
  <div
    v-if="options.choice === 'new'"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('groups.name') }}<RequiredMark :is-required="true" /></label>
    <input
      :id="fieldIds.name"
      v-model="options.name"
      class="input"
      maxlength="120"
      required
      :placeholder="translate('groups.namePh')"
      :aria-invalid="!!error"
    >
  </div>
  <div
    v-else
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.existing"
      class="label"
    >{{ translate('groups.whichGroup') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="fieldIds.existing"
      v-model="options.groupId"
      class="input"
      required
      :aria-invalid="!!error"
    >
      <option
        :value="null"
        disabled
      >
        {{ translate('groups.pickGroup') }}
      </option>
      <option
        v-for="group in groups"
        :key="group.id"
        :value="group.id"
      >
        {{ translate('groups.summary', { name: group.name, count: group.optionCount }) }}
      </option>
    </select>
  </div>
  <FieldError
    class="md:col-span-2"
    :message="error"
  />
  <div>
    <label
      :for="fieldIds.total"
      class="label"
    >{{ translate('giftRequest.optionsTotal') }}<RequiredMark :is-required="true" /></label>
    <UnitsStepper
      :id="fieldIds.total"
      v-model="options.total"
      :min="1"
      :max="MAX_GIFT_QUANTITY"
      :disabled="settings.quantityMode !== 'available'"
    />
    <p class="hint">
      {{ translate('giftRequest.optionsTotalHint') }}
    </p>
  </div>
  <RequestChoiceCards
    v-if="isRepeatAsked"
    v-model="options.repeat"
    :legend="translate('giftRequest.repeatLabel')"
    :cards="repeatCards"
  />
  <RequestChoiceCards
    v-if="isPartialAsked"
    v-model="options.partialOk"
    :legend="translate('giftForm.partialLabel', { count: options.total })"
    :cards="partialCards"
  />
</template>
