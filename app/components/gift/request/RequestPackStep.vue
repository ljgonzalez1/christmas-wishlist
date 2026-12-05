<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import type { GiftRequestActions } from '~/composables/gift-request-actions'
import type { GiftRequestState } from '~/composables/gift-request'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'
import type { DraftEntry } from '~/utils/gift-request/draft'
import { listPackItems } from '~/utils/gift-request/pack-structure'

/**
 * 16.14.0: "Mi pack" — its name, how it is received and what it holds, in one screen (the editor every gift and
 * group returns to). Gifts, gift cards, money (one directly in the pack) and groups are added here; choosing some of
 * its options, it holds single gifts only.
 */
const props = defineProps<{ state: GiftRequestState, actions: GiftRequestActions, problem: string | null, describeEntry: (entry: DraftEntry) => string }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const pack = toRef(props.state.draft, 'pack')
const fieldIds = { name: useId() }
const nameMode = computed(() => settings.value.giftRequestModes.packName)
const items = computed(() => listPackItems(pack.value))
const isPartialAsked = computed(() => pack.value.rule.mode === 'all' && pack.value.rule.sets > 1 && settings.value.quantityMode === 'available')
const partialCards = computed<ChoiceCard<boolean>[]>(() => [
  { value: true, title: translate('giftForm.partialSome'), hint: translate('giftForm.partialSomeHint') },
  { value: false, title: translate('giftForm.partialAll'), hint: translate('giftForm.partialAllHint') },
])

function openItem(key: string): void {
  const entry = pack.value.entries.find(candidate => candidate.key === key)
  if (entry) props.actions.openEntry(entry)
  else props.actions.editGroup(key)
}

function removeItem(key: string): void {
  if (pack.value.groups.some(group => group.key === key)) props.actions.removePackGroup(key)
  else props.actions.removePackEntry(key)
}
</script>

<template>
  <div
    v-if="isQuestionShown(settings.giftRequestModes, 'packName')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('giftRequest.packName') }}<RequiredMark
      :is-required="nameMode === 'required'"
      :is-recommended="nameMode === 'recommended'"
    /></label>
    <input
      :id="fieldIds.name"
      v-model="pack.name"
      class="input"
      maxlength="120"
      :required="nameMode === 'required'"
      :placeholder="translate('giftRequest.packNamePh')"
    >
    <p
      v-if="nameMode !== 'required'"
      class="hint"
    >
      {{ translate('giftRequest.packNameHint') }}
    </p>
  </div>
  <RequestReceiveRule
    :rule="pack.rule"
    :is-choose-allowed="!pack.groups.length"
  />
  <RequestChoiceCards
    v-if="isPartialAsked"
    v-model="pack.partialOk"
    :legend="translate('giftRequest.setsPartial', { count: pack.rule.sets })"
    :cards="partialCards"
  />
  <RequestPackContents
    :items="items"
    :can-add-money="actions.canAddMoney()"
    :can-add-group="pack.rule.mode === 'all'"
    :describe-entry="describeEntry"
    @add="(kind: GiftKind) => actions.addPackEntry(kind)"
    @add-group="actions.addPackGroup"
    @open="openItem"
    @remove="removeItem"
    @move="(key: string, step: -1 | 1) => actions.movePackItem(key, step)"
  />
  <p
    v-if="pack.rule.mode === 'choose'"
    class="hint md:col-span-2"
  >
    {{ translate('giftRequest.noGroupsInChoice') }}
  </p>
  <FieldError
    class="md:col-span-2"
    :message="problem"
  />
</template>
