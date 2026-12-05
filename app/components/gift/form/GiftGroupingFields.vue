<script setup lang="ts">
import type { GiftGroupSummary } from '#shared/contracts/gift'
import { useI18n } from '~/composables/i18n'
import { useGiftGroupService } from '~/composables/services'
import { OPTIONAL_PART_CHOICE, type GiftFormValues } from '~/utils/gift-form-values'

/**
 * Before the "no guarantee" note: an independent gift (the default), one option of a group — the same handbag in
 * green, red or blue — so the person asks for one of them, or (16.8.0) an element of a set, given together with the
 * others (a pencil, its leads and an eraser). A new group or set by name, or one of their own; joining a set, it
 * goes in a part of its own (always included; 16.11.1: or optional, "maybe D") or as one more choice of a part
 * ("A or B").
 */
const props = defineProps<{ values: GiftFormValues, errors: Record<string, string>, savedGroupId?: string | null }>()
const { translate } = useI18n()
const groupService = useGiftGroupService()
const form = toRef(props, 'values')
const allGroups = ref<GiftGroupSummary[]>([])
const isLoaded = ref(false)
const groupName = useId()
const choiceName = useId()
const fieldIds = { newName: useId(), existing: useId(), note: useId(), part: useId() }
const wantedKind = computed(() => (form.value.grouping === 'element' ? 'set' : 'options'))
const groups = computed(() => allGroups.value.filter(group => group.kind === wantedKind.value))
const chosenSet = computed(() => groups.value.find(group => group.id === form.value.groupId && group.kind === 'set') ?? null)
/** The part is chosen when an element joins a set (its place inside one it is already in is arranged in the set) */
const isPartAsked = computed(() => form.value.grouping === 'element' && form.value.groupChoice === 'existing' && !!chosenSet.value && chosenSet.value.id !== props.savedGroupId)

async function loadGroups(): Promise<void> {
  allGroups.value = (await groupService.listOwnGroups().catch(() => ({ items: [] }))).items
  isLoaded.value = true
}

/** An existing group brings its units (they apply to every option or set). */
function applyGroupUnits(groupId: string | null): void {
  const group = allGroups.value.find(entry => entry.id === groupId)
  form.value.partId = null
  if (!group) return
  form.value.quantity = group.quantity
  form.value.partialOk = group.quantity > 1 ? group.partialOk : null
}

watch(() => form.value.grouping, (grouping) => {
  if (grouping !== 'single' && !isLoaded.value) void loadGroups()
}, { immediate: true })
watch([groups, isLoaded], () => {
  if (isLoaded.value && !groups.value.length) form.value.groupChoice = 'new'
  if (form.value.groupId && !groups.value.some(group => group.id === form.value.groupId) && isLoaded.value) form.value.groupId = null
})
watch(() => form.value.groupId, applyGroupUnits)

const OPTIONS = [
  { value: 'single', title: 'groups.singleTitle', hint: 'groups.singleHint' },
  { value: 'option', title: 'groups.optionTitle', hint: 'groups.optionHint' },
  { value: 'element', title: 'sets.elementTitle', hint: 'sets.elementHint' },
] as const

function describePart(part: GiftGroupSummary['parts'][number]): string {
  const names = part.names.join(' / ')
  return translate('sets.joinPart', { part: part.label ? `${part.label}: ${names}` : names })
}
</script>

<template>
  <fieldset class="md:col-span-2">
    <legend class="label">
      {{ translate('groups.question') }}<RequiredMark :is-required="true" />
    </legend>
    <div class="grid gap-2">
      <div class="grid gap-2 sm:grid-cols-3">
        <label
          v-for="option in OPTIONS"
          :key="option.value"
          class="flex cursor-pointer gap-3 rounded-2xl border-2 p-3 transition-colors has-[:checked]:border-berry-600 has-[:checked]:bg-berry-500/10"
        >
          <input
            v-model="form.grouping"
            type="radio"
            :name="groupName"
            :value="option.value"
            class="mt-1 size-5 shrink-0 accent-berry-600"
          >
          <span class="min-w-0">
            <span class="block font-bold">{{ translate(option.title) }}</span>
            <span class="hint block">{{ translate(option.hint) }}</span>
          </span>
        </label>
      </div>
      <div
        v-if="form.grouping !== 'single'"
        class="glass-soft grid gap-2.5 p-3"
      >
        <p
          :id="fieldIds.note"
          class="text-sm font-semibold"
        >
          {{ form.grouping === 'element' ? translate('sets.elementNote') : translate('groups.oneOfNote') }}
        </p>
        <div
          v-if="groups.length"
          class="flex flex-wrap gap-x-4 gap-y-1"
          role="radiogroup"
          :aria-label="translate('groups.whichGroup')"
        >
          <label
            v-for="choice in (['existing', 'new'] as const)"
            :key="choice"
            class="flex cursor-pointer items-center gap-2 font-semibold"
          >
            <input
              v-model="form.groupChoice"
              type="radio"
              :name="choiceName"
              :value="choice"
              class="accent-berry-600"
            >
            {{ form.grouping === 'element' ? translate(choice === 'new' ? 'sets.newSet' : 'sets.existingSet') : translate(choice === 'new' ? 'groups.newGroup' : 'groups.existingGroup') }}
          </label>
        </div>
        <div v-if="form.groupChoice === 'new' || !groups.length">
          <label
            :for="fieldIds.newName"
            class="label"
          >{{ form.grouping === 'element' ? translate('sets.name') : translate('groups.name') }}<RequiredMark :is-required="true" /></label>
          <input
            :id="fieldIds.newName"
            v-model="form.newGroupName"
            class="input"
            maxlength="120"
            required
            :placeholder="form.grouping === 'element' ? translate('sets.namePh') : translate('groups.namePh')"
            :aria-describedby="fieldIds.note"
            :aria-invalid="!!errors.newGroupName"
          >
          <FieldError :message="errors.newGroupName" />
        </div>
        <div v-else>
          <label
            :for="fieldIds.existing"
            class="label"
          >{{ form.grouping === 'element' ? translate('sets.whichSet') : translate('groups.whichGroup') }}<RequiredMark :is-required="true" /></label>
          <select
            :id="fieldIds.existing"
            v-model="form.groupId"
            class="input"
            required
            :aria-describedby="fieldIds.note"
            :aria-invalid="!!errors.groupId"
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
              {{ translate(group.kind === 'set' ? 'sets.summary' : 'groups.summary', { name: group.name, count: group.optionCount, quantity: group.quantity }) }}
            </option>
          </select>
          <FieldError :message="errors.groupId ?? errors.newGroupName" />
        </div>
        <div v-if="isPartAsked && chosenSet">
          <label
            :for="fieldIds.part"
            class="label"
          >{{ translate('sets.whichPart') }}<RequiredMark :is-required="true" /></label>
          <select
            :id="fieldIds.part"
            v-model="form.partId"
            class="input"
          >
            <option :value="null">
              {{ translate('sets.ownPart') }}
            </option>
            <option :value="OPTIONAL_PART_CHOICE">
              {{ translate('sets.optionalPart') }}
            </option>
            <option
              v-for="part in chosenSet.parts"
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
      </div>
    </div>
  </fieldset>
</template>
