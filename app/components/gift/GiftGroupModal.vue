<script setup lang="ts">
import { isReadOnlyConnection, useConnectionState } from '~/composables/connectivity'
import { useGiftDetailDialog, useGiftEditorDialog } from '~/composables/gift-dialogs'
import { useGiftGroupPicker } from '~/composables/gift-group-picker'
import { useI18n } from '~/composables/i18n'
import { useSessionState } from '~/composables/session-state'
import { useSiteSettings } from '~/composables/site-settings'

/**
 * Every option of a group. A giver picks the one(s) they give — one, a few, or exactly what is left when the group
 * goes all together — and sees what they already chose, in the owner's order; the owner edits options, adds one,
 * renames the group, moves options up and down (16.6.1) or makes it a set (16.8.0). A set opens GiftSetModal.
 * 16.11.1: each option with its photo, name and when it was created.
 */
const picker = useGiftGroupPicker()
const { dialog, options, units, choice, pickedTotal, isPickValid, heldOptions, isBusy, readPick, readOptionMax } = picker
const { translate, describeGiftName, describeGiftPrice } = useI18n()
const { openGiftDetail } = useGiftDetailDialog()
const { openGiftEditing } = useGiftEditorDialog()
const session = useSessionState()
const settings = useSiteSettings()
const connection = useConnectionState()
const groupName = computed(() => dialog.value.group?.name ?? '')
const isOwner = computed(() => options.value[0]?.ownerId === session.value.user?.id)
const isReadOnly = computed(() => isReadOnlyConnection(connection.value))
const canOrder = computed(() => isOwner.value && !isReadOnly.value && options.value.length > 1)
const isSingle = computed(() => choice.value?.max === 1)
const groupInputName = useId()

const lead = computed(() => {
  const current = units.value
  if (!current) return ''
  if (isOwner.value) return current.quantity > 1 ? translate('groups.ownerLeadMany', { count: current.quantity }) : translate('groups.ownerLeadOne')
  const owner = options.value[0]?.ownerName ?? ''
  if (!choice.value) return current.held > 0 ? translate('groups.allChosen') : translate('groups.covered')
  if (isSingle.value) return translate('groups.giverLeadOne', { owner })
  if (choice.value.min === choice.value.max) return translate('groups.giverLeadAll', { count: choice.value.max })
  return translate('groups.giverLeadSome', { owner, count: current.quantity, free: choice.value.max })
})
</script>

<template>
  <BaseModal
    :open="dialog.isOpen && dialog.group?.kind !== 'set'"
    :title="groupName"
    size="lg"
    @close="picker.closeGiftGroup"
  >
    <div class="grid gap-3">
      <p class="glass-soft p-3 font-semibold">
        {{ lead }}
      </p>
      <GroupRenameField
        v-if="isOwner && !isReadOnly && dialog.group"
        :group-id="dialog.group.id"
        :name="groupName"
      />
      <p
        v-if="isReadOnly"
        class="hint"
      >
        {{ connection === 'maintenance' ? translate('errors.maintenance') : translate('errors.offline') }}
      </p>
      <p
        v-if="canOrder"
        class="hint"
      >
        {{ translate('groups.orderHint') }}
      </p>
      <ul class="grid gap-2">
        <li
          v-for="(option, index) in options"
          :key="option.id"
          class="glass-soft flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 p-2"
          :class="{ 'border-berry-600 bg-berry-500/10': readPick(option) > 0 }"
        >
          <OptionOrderButtons
            v-if="canOrder"
            :name="describeGiftName(option)"
            :is-first="index === 0"
            :is-last="index === options.length - 1"
            :disabled="isBusy"
            @move="step => picker.moveOption(index, step)"
          />
          <button
            type="button"
            class="size-14 shrink-0 overflow-hidden rounded-xl bg-surface-soft sm:size-20"
            :aria-label="translate('gift.viewDetails', { name: describeGiftName(option) })"
            @click="openGiftDetail(option.id, option)"
          >
            <GiftPhoto
              :url="option.photoUrl"
              :name="describeGiftName(option)"
              decorative
              class="size-full"
            />
          </button>
          <div class="min-w-32 flex-1 basis-32">
            <p class="break-words font-bold leading-snug">
              {{ describeGiftName(option) }}
            </p>
            <p class="break-words text-sm text-muted">
              {{ describeGiftPrice(option) }}<span v-if="option.variant"> · {{ option.variant }}</span><span v-if="option.store"> · {{ option.store }}</span>
            </p>
            <GiftCreatedLine :created-at="option.createdAt" />
            <p
              v-if="option.reservation?.reservedByMe"
              class="text-sm font-semibold text-ok"
            >
              {{ translate('groups.yours', { count: option.reservation.quantity }) }}
            </p>
          </div>
          <OptionBadges
            :priority="option.priority"
            :secondhand-ok="option.secondhandOk"
          />
          <button
            v-if="isOwner && !isReadOnly"
            type="button"
            class="btn btn-ghost btn-sm shrink-0"
            @click="openGiftEditing(option)"
          >
            {{ translate('common.edit') }}
          </button>
          <label
            v-else-if="choice && isSingle && !isReadOnly"
            class="flex shrink-0 cursor-pointer items-center gap-1.5 font-semibold"
          >
            <input
              type="radio"
              :name="groupInputName"
              class="size-5 accent-berry-600"
              :checked="readPick(option) === 1"
              @change="picker.setPick(option.id, 1)"
            >
            <span class="sr-only">{{ translate('groups.pickThis', { name: describeGiftName(option) }) }}</span>
          </label>
          <UnitsStepper
            v-else-if="choice && !isReadOnly"
            :id="`${groupInputName}-${option.id}`"
            class="ml-auto shrink-0"
            :model-value="readPick(option)"
            :min="0"
            :max="readOptionMax(option)"
            :label="translate('groups.howMany', { name: describeGiftName(option) })"
            @update:model-value="count => picker.setPick(option.id, count)"
          />
        </li>
      </ul>
    </div>
    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <GroupOwnerActions
          v-if="isOwner && !isReadOnly && dialog.group && units"
          :group="dialog.group"
          :options="options"
          :units="units"
        />
        <template v-else-if="!isReadOnly">
          <span
            v-if="choice && !isSingle"
            class="font-semibold"
            aria-live="polite"
          >{{ translate('groups.picked', { count: pickedTotal, target: choice.min === choice.max ? choice.max : `${choice.min}–${choice.max}` }) }}</span>
          <div class="ml-auto flex flex-wrap gap-2">
            <button
              v-if="heldOptions.length && settings.allowRelease"
              type="button"
              class="btn btn-danger"
              :disabled="isBusy"
              @click="picker.releaseAll"
            >
              {{ translate('groups.releaseAll') }}
            </button>
            <button
              v-if="choice"
              type="button"
              class="btn btn-primary"
              :disabled="!isPickValid || isBusy"
              @click="picker.submitPicks"
            >
              {{ heldOptions.length ? translate('giftDetail.takeMore') : translate('groups.reserve') }}
            </button>
          </div>
        </template>
      </div>
    </template>
  </BaseModal>
</template>
