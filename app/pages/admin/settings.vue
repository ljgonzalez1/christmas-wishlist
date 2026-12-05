<script setup lang="ts">
import { useI18n } from '~/composables/i18n'
import { useSettingsGroups } from '~/composables/settings-groups'
import { useSiteSettingsForm } from '~/composables/site-settings-form'
import { hasOwnSaving } from '~/utils/settings-sections'

/**
 * The site settings (16.10.1: in small groups instead of one long page). A row of tabs opens one group at a time;
 * every group's changes stay while switching and are saved together from the bar at the bottom (only what changed is
 * sent). The reminders keep their own form and button. All groups are rendered (only the open one shows), so the
 * server and the browser render the same page.
 */
definePageMeta({ layout: 'admin' })
const { translate } = useI18n()
useHead(() => ({ title: translate('admin.settings.title') }))
const { values, errors, isSaving, unsavedSettings, hasUnsavedChanges, saveSiteSettings, discardChanges } = useSiteSettingsForm()
const { fieldErrors, formError } = errors
const { activeSection, errorCounts, unsavedSections } = useSettingsGroups({ fieldErrors, unsavedSettings, hasUnsavedChanges })
</script>

<template>
  <div class="grid gap-3 sm:gap-5">
    <PageHeader
      :title="translate('admin.settings.title')"
      :lead="translate('admin.settings.pageLead')"
    />
    <SettingsSectionTabs
      v-model="activeSection"
      :unsaved="unsavedSections"
      :error-counts="errorCounts"
    />
    <form
      v-show="!hasOwnSaving(activeSection)"
      method="post"
      class="grid gap-3 sm:gap-5"
      novalidate
      @submit.prevent="saveSiteSettings"
    >
      <SettingsGroup
        v-show="activeSection === 'general'"
        :title="translate('admin.settings.sections.general.title')"
        :lead="translate('admin.settings.sections.general.lead')"
      >
        <SettingsGeneralFields
          :values="values"
          :field-errors="fieldErrors"
        />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'accounts'"
        :title="translate('admin.settings.sections.accounts.title')"
        :lead="translate('admin.settings.sections.accounts.lead')"
      >
        <SettingsAccountsFields :values="values" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'privacy'"
        :title="translate('admin.settings.sections.privacy.title')"
        :lead="translate('admin.settings.sections.privacy.lead')"
      >
        <SettingsPrivacyFields :values="values" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'giftFields'"
        :title="translate('admin.settings.sections.giftFields.title')"
        :lead="translate('admin.settings.sections.giftFields.lead')"
      >
        <GiftFieldModesEditor :modes="values.giftFieldModes" />
        <GiftRequestModesEditor :modes="values.giftRequestModes" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'photos'"
        :title="translate('admin.settings.sections.photos.title')"
        :lead="translate('admin.settings.sections.photos.lead')"
      >
        <PhotoMinSideField v-model="values.photoMinSide" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'giftEditing'"
        :title="translate('admin.settings.sections.giftEditing.title')"
        :lead="translate('admin.settings.sections.giftEditing.lead')"
      >
        <GiftEditRulesEditor :rules="values.giftEditRules" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'amounts'"
        :title="translate('admin.settings.sections.amounts.title')"
        :lead="translate('admin.settings.sections.amounts.lead')"
      >
        <GiftRulesFields
          :values="values"
          :field-errors="fieldErrors"
        />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'notices'"
        :title="translate('admin.settings.sections.notices.title')"
        :lead="translate('admin.settings.sections.notices.lead')"
      >
        <SettingsNoticesFields :values="values" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'maintenance'"
        :title="translate('admin.settings.sections.maintenance.title')"
        :lead="translate('admin.settings.sections.maintenance.lead')"
      >
        <MaintenanceFields :values="values" />
      </SettingsGroup>
      <SettingsGroup
        v-show="activeSection === 'connectivity'"
        :title="translate('admin.settings.sections.connectivity.title')"
        :lead="translate('admin.settings.sections.connectivity.lead')"
      >
        <ConnectivityFields
          :values="values"
          :field-errors="fieldErrors"
        />
      </SettingsGroup>
      <SettingsSaveBar
        :has-unsaved-changes="hasUnsavedChanges"
        :is-saving="isSaving"
        :form-error="formError"
        @discard="discardChanges"
      />
    </form>
    <ReminderStagesCard v-show="activeSection === 'reminders'" />
  </div>
</template>
