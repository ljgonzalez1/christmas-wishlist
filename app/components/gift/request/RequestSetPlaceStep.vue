<script setup lang="ts">
import type { GiftKind } from '#shared/constants/statuses'
import type { GiftGroupSummary } from '#shared/contracts/gift'
import type { GiftRequestState } from '~/composables/gift-request'
import { useI18n } from '~/composables/i18n'
import { useGiftGroupService } from '~/composables/services'
import { useSiteSettings } from '~/composables/site-settings'
import type { ChoiceCard } from '~/utils/gift-request/choice-card'
import { switchGiftKind } from '~/utils/gift-form-values'

/**
 * 16.14.0: adding to one of the owner's packs from that pack: what (a gift, a gift card or money) and how it goes —
 * a part of its own (always included, or optional: "maybe") or one more choice of one of its parts ("A or B").
 */
const props = defineProps<{ state: GiftRequestState }>()
const { translate } = useI18n()
const settings = useSiteSettings()
const groupService = useGiftGroupService()
const parts = ref<GiftGroupSummary['parts']>([])
const fieldIds = { part: useId() }
const place = computed(() => props.state.draft.setPlace)
const entry = computed(() => props.state.draft.entries[0]!)

const kind = computed<GiftKind>({
  get: () => entry.value.values.kind,
  set: (next) => {
    if (next !== entry.value.values.kind) entry.value.values = switchGiftKind(entry.value.values, next, settings.value)
  },
})
const kindCards = computed<ChoiceCard<GiftKind>[]>(() => [
  { value: 'item', title: translate('giftRequest.kind.item'), emoji: '🎁' },
  { value: 'giftcard', title: translate('giftRequest.kind.card'), emoji: '💳' },
  { value: 'money', title: translate('giftRequest.kind.money'), emoji: '💵' },
])

onMounted(async () => {
  const groupId = place.value?.group.id
  const groups = (await groupService.listOwnGroups().catch(() => ({ items: [] }))).items
  parts.value = groups.find(group => group.id === groupId)?.parts ?? []
})

function describePart(part: GiftGroupSummary['parts'][number]): string {
  const names = part.names.join(' / ')
  return translate('sets.joinPart', { part: part.label ? `${part.label}: ${names}` : names })
}
</script>

<template>
  <RequestChoiceCards
    v-model="kind"
    :legend="translate('giftRequest.kind.label')"
    :cards="kindCards"
    :columns="3"
  />
  <div
    v-if="place"
    class="md:col-span-2"
  >
    <label
      :for="fieldIds.part"
      class="label"
    >{{ translate('giftRequest.placeLabel') }}<RequiredMark :is-required="true" /></label>
    <select
      :id="fieldIds.part"
      v-model="place.partId"
      class="input"
    >
      <option :value="null">
        {{ translate('sets.ownPart') }}
      </option>
      <option value="optional">
        {{ translate('sets.optionalPart') }}
      </option>
      <option
        v-for="part in parts"
        :key="part.id"
        :value="part.id"
      >
        {{ describePart(part) }}
      </option>
    </select>
    <p class="hint">
      {{ translate('sets.whichPartHint') }}
    </p>
  </div>
</template>
