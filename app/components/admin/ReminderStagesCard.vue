<script setup lang="ts">
import { REMINDER_LIMITS, REMINDER_NOTICES, type ReminderNotice, type ReminderStage } from '#shared/domain/gift-reminders'
import type { MessageKey } from '#shared/i18n/message-types'
import { useI18n } from '~/composables/i18n'
import { useReminderSettingsEditor } from '~/composables/reminder-settings-editor'

/**
 * Reminder stages: from how many days before the event, the minimum of gift options, whether members see that
 * number, and which notices go out. Members whose own maximum is at or below a stage's minimum skip that stage.
 */
const { translate } = useI18n()
const { draft, errors, isSaving, canAddStage, addStage, removeStage, restoreDefaults, saveReminderSettings } = await useReminderSettingsEditor()
const { formError } = errors
const NOTICE_LABEL_KEYS: Record<ReminderNotice, MessageKey> = {
  notification: 'admin.reminders.notices.notification', warning: 'admin.reminders.notices.warning', modal_few: 'admin.reminders.notices.modal_few',
  modal_consequences: 'admin.reminders.notices.modal_consequences', modal_unreachable: 'admin.reminders.notices.modal_unreachable',
  email: 'admin.reminders.notices.email',
}

function toggleNotice(stage: ReminderStage, notice: ReminderNotice): void {
  stage.notices = stage.notices.includes(notice) ? stage.notices.filter(entry => entry !== notice) : [...stage.notices, notice]
}
</script>

<template>
  <form
    method="post"
    class="card grid gap-3 sm:gap-4"
    novalidate
    @submit.prevent="saveReminderSettings"
  >
    <div>
      <h2 class="section-title">
        {{ translate('admin.reminders.title') }}
      </h2>
      <p class="text-sm text-muted">
        {{ translate('admin.reminders.lead') }}
      </p>
    </div>
    <SettingSwitch
      v-model="draft.enabled"
      :label="translate('admin.reminders.enabled')"
    />
    <fieldset
      v-for="stage in draft.stages"
      :key="stage.id"
      class="glass-soft p-2.5 sm:p-3"
      :disabled="!draft.enabled"
    >
      <div class="grid gap-2 sm:grid-cols-[auto_auto_1fr_auto] sm:items-end sm:gap-3">
        <label class="grid gap-1 text-sm font-semibold">
          {{ translate('admin.reminders.daysBefore') }}
          <input
            v-model.number="stage.daysBefore"
            class="input w-24"
            type="number"
            min="0"
            :max="REMINDER_LIMITS.maxDaysBefore"
            inputmode="numeric"
          >
        </label>
        <label class="grid gap-1 text-sm font-semibold">
          {{ translate('admin.reminders.minimum') }}
          <input
            v-model.number="stage.minimumOptions"
            class="input w-24"
            type="number"
            min="1"
            :max="REMINDER_LIMITS.maxMinimumOptions"
            inputmode="numeric"
          >
        </label>
        <div class="grid gap-1.5">
          <label class="flex items-center gap-2 text-sm">
            <input
              v-model="stage.isMinimumShown"
              type="checkbox"
            >
            {{ translate('admin.reminders.minimumShown') }}
          </label>
          <div class="flex flex-wrap gap-x-3 gap-y-1">
            <label
              v-for="notice in REMINDER_NOTICES"
              :key="notice"
              class="flex items-center gap-1.5 text-sm"
            >
              <input
                type="checkbox"
                :checked="stage.notices.includes(notice)"
                @change="toggleNotice(stage, notice)"
              >
              {{ translate(NOTICE_LABEL_KEYS[notice]) }}
            </label>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          @click="removeStage(stage.id)"
        >
          {{ translate('common.delete') }}
        </button>
      </div>
    </fieldset>
    <p
      v-if="formError"
      class="field-error"
      role="alert"
    >
      {{ formError }}
    </p>
    <div class="actions">
      <button
        type="button"
        class="btn btn-ghost"
        :disabled="!canAddStage"
        @click="addStage"
      >
        {{ translate('admin.reminders.addStage') }}
      </button>
      <button
        type="button"
        class="btn btn-ghost"
        @click="restoreDefaults"
      >
        {{ translate('admin.reminders.restore') }}
      </button>
      <button
        type="submit"
        class="btn btn-primary"
        :disabled="isSaving"
      >
        <span
          v-if="isSaving"
          class="spinner"
        />{{ translate('common.save') }}
      </button>
    </div>
  </form>
</template>
