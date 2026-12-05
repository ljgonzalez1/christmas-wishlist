<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useGiftDetailDialog, useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useGiftSetOwner } from '~/composables/gift-set-owner'
import { useGiftSetPicker } from '~/composables/gift-set-picker'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'
import { describeSetPriceSpan } from '~/utils/gift-sets'

/**
 * A combined gift (16.8.0; 16.9.0: alternatives with units and the "combined gift" marker): what it is and what it
 * costs whole, every part in order, what is always included and each choice ("A or B"). A giver picks in each choice
 * (sharing an alternative's units when it has several elements), how many whole sets, and gives it whole (or gives it
 * back whole); the owner edits elements, adds one, renames the set and arranges its parts (16.10.3: and the choices
 * inside a part), and takes elements or whole parts out while nobody gives it.
 */
const picker = useGiftSetPicker()
const { dialog, isSet, elements, parts, units, choice, shares, sets, isBusy, isValid, total } = picker
const { translate, formatMoney } = useI18n()
const { openGiftDetail } = useGiftDetailDialog()
const { openGiftEditing, openGiftCreation } = useGiftEditorDialog()
const session = useSessionState()
const settings = useSiteSettings()
const connection = useConnectionState()
const { isEditing, saveStructure, removeElement } = useGiftSetOwner(picker)
const setName = computed(() => dialog.value.group?.name ?? '')
const isOwner = computed(() => elements.value[0]?.ownerId === session.value.user?.id)
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const isHeld = computed(() => (units.value?.held ?? 0) > 0)
/** Taking elements out: refused by the server while somebody gives it (an owner who may not know finds out then) */
const canRemove = computed(() => isOwner.value && !isReadOnly.value && !isHeld.value)
const stepperId = useId()
const span = computed(() => describeSetPriceSpan(parts.value, settings.value.amountLimits.maximum))
const spanLine = computed(() => {
  if (!span.value) return null
  if (span.value.min === span.value.max) return translate('sets.costsWhole', { price: formatMoney(span.value.min) })
  return translate('sets.costsWholeRange', { min: formatMoney(span.value.min), max: formatMoney(span.value.max) })
})

const lead = computed(() => {
  const current = units.value
  if (!current) return ''
  if (isOwner.value) return translate(current.quantity > 1 ? 'sets.ownerLeadMany' : 'sets.ownerLeadOne', { count: current.quantity })
  if (isHeld.value) return translate('sets.youGive', { count: current.held })
  if (!choice.value) return translate('groups.covered')
  return translate(current.quantity > 1 ? 'sets.giverLeadMany' : 'sets.giverLeadOne', { owner: elements.value[0]?.ownerName ?? '', count: choice.value.max })
})

function addElement(): void {
  const group = dialog.value.group
  if (!group || !units.value) return
  openGiftCreation(null, { ...group, quantity: units.value.quantity, partialOk: units.value.partialOk, optionCount: elements.value.length, parts: [] })
}
</script>

<template>
  <BaseModal
    :open="isSet"
    :title="setName"
    size="lg"
    @close="picker.closeGiftGroup"
  >
    <div class="grid gap-3">
      <CombinedGiftNotice
        :lead="lead"
        :price-line="spanLine"
      />
      <GroupRenameField
        v-if="isOwner && !isReadOnly && dialog.group"
        :group-id="dialog.group.id"
        :name="setName"
      />
      <p
        v-if="isReadOnly"
        class="hint"
      >
        {{ connection === 'maintenance' ? translate('errors.maintenance') : translate('errors.offline') }}
      </p>
      <GiftSetEditor
        v-if="isEditing"
        :parts="parts"
        :is-busy="isBusy"
        :can-remove="canRemove"
        @save="saveStructure"
        @cancel="isEditing = false"
      />
      <GiftSetParts
        v-else
        :parts="parts"
        :shares="shares"
        :read-picks="picker.readPicks"
        :is-chosen="picker.isAlternativeChosen"
        :read-share-left="picker.readShareLeft"
        :can-choose="!isOwner && !!choice && !isReadOnly"
        :can-edit="isOwner && !isReadOnly"
        :can-remove="canRemove"
        :amounts="picker.packAmounts.amounts.value"
        :amount-ids="picker.packAmounts.chosen.value.map(element => element.id)"
        :is-amount-valid="picker.packAmounts.isAmountValid"
        @toggle="picker.toggleAlternative"
        @share="picker.setShare"
        @edit="openGiftEditing"
        @remove="removeElement"
        @detail="element => openGiftDetail(element.id, element)"
        @amount="picker.packAmounts.setAmount"
      />
    </div>
    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <template v-if="isOwner">
          <span
            v-if="!isReadOnly && !isEditing"
            class="flex flex-wrap gap-2"
          >
            <button
              type="button"
              class="btn btn-primary"
              @click="addElement"
            >{{ translate('sets.addElement') }}</button>
            <button
              type="button"
              class="btn btn-ghost"
              @click="isEditing = true"
            >{{ translate('sets.arrange') }}</button>
          </span>
        </template>
        <template v-else-if="!isReadOnly">
          <span class="flex flex-wrap items-center gap-3">
            <UnitsStepper
              v-if="choice && choice.max > choice.min"
              :id="stepperId"
              v-model="sets"
              :min="choice.min"
              :max="choice.max"
              :label="translate('sets.howMany')"
            />
            <span
              v-if="choice && total !== null"
              class="font-semibold"
              aria-live="polite"
            >{{ translate('sets.total', { total: formatMoney(total) }) }}</span>
          </span>
          <div class="ml-auto flex flex-wrap gap-2">
            <button
              v-if="isHeld && settings.allowRelease"
              type="button"
              class="btn btn-danger"
              :disabled="isBusy"
              @click="picker.giveBack"
            >
              {{ translate('sets.releaseSet') }}
            </button>
            <button
              v-if="choice"
              type="button"
              class="btn btn-primary"
              :disabled="!isValid || isBusy"
              @click="picker.giveSet"
            >
              {{ translate('sets.giveSet') }}
            </button>
          </div>
        </template>
      </div>
    </template>
  </BaseModal>
</template>
