<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import { isQuestionShown } from '#shared/domain/gift-request-modes'
import type { GiftRequestActions } from '~/composables/gift-request-actions'
import { useI18n } from '~/composables/i18n'
import { useSiteSettings } from '~/composables/site-settings'
import { hasMoney, type DraftEntry, type DraftGroup } from '~/utils/gift-request/draft'

/**
 * 16.14.0: a group inside the pack — its name, whether it is essential, how it is received and what it holds — in one
 * screen (the editor its gifts return to). It holds gifts, gift cards and money (one), never another group.
 */
const props = defineProps<{ group: DraftGroup, actions: GiftRequestActions, problem: string | null, describeEntry: (entry: DraftEntry) => string }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const form = toRef(props, 'group')
const fieldIds = { name: useId() }
const nameMode = computed(() => settings.value.giftRequestModes.groupName)
const items = computed(() => props.group.entries.map(entry => ({ entry })))

function openItem(key: string): void {
  const entry = props.group.entries.find(candidate => candidate.key === key)
  if (entry) props.actions.openEntry(entry)
}
</script>

<template>
  <div
    v-if="isQuestionShown(settings.giftRequestModes, 'groupName')"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.name"
      class="label"
    >{{ translate('giftRequest.groupName') }}<RequiredMark
      :is-required="nameMode === 'required'"
      :is-recommended="nameMode === 'recommended'"
    /></label>
    <input
      :id="fieldIds.name"
      v-model="form.label"
      class="input"
      maxlength="120"
      :required="nameMode === 'required'"
      :placeholder="translate('giftRequest.groupNamePh')"
    >
  </div>
  <RequestEssentialChoice
    v-if="isQuestionShown(settings.giftRequestModes, 'optionality')"
    v-model="form.isOptional"
  />
  <RequestReceiveRule :rule="form.rule" />
  <RequestPackContents
    :items="items"
    :can-add-money="!hasMoney(group.entries)"
    :can-add-group="false"
    :describe-entry="describeEntry"
    @add="(kind: GiftKind) => actions.addPackEntry(kind, group.key)"
    @open="openItem"
    @remove="actions.removePackEntry"
    @move="(key: string, step: -1 | 1) => actions.movePackItem(key, step, group.key)"
  />
  <FieldError
    class="md:col-span-2"
    :message="problem"
  />
</template>
