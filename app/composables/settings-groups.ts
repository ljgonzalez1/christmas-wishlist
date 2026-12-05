import type { Ref } from 'vue'
import { countSectionErrors, findFieldSection, readSettingsSection, type SettingsSection } from '~/utils/settings-sections'
import { useConfirmDialog } from './confirm-dialog'
import { useI18n } from './i18n'

interface SettingsGroupsInput {
  fieldErrors: Ref<Record<string, string>>
  unsavedSettings: Ref<string[]>
  hasUnsavedChanges: Ref<boolean>
}

/**
 * Which group of the settings is open (16.10.1): read from ?section= (so the server renders the same group), kept in
 * the address while switching (without a navigation: the values being edited stay), marked when it has unsaved
 * changes or errors, and opened by itself when a save is refused for a field of another group. Leaving the page with
 * unsaved changes asks first.
 */
export function useSettingsGroups(input: SettingsGroupsInput) {
  const route = useRoute()
  const { translate } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const activeSection = ref<SettingsSection>(readSettingsSection(route.query.section))
  const errorCounts = computed(() => countSectionErrors(input.fieldErrors.value))
  const unsavedSections = computed(() => new Set(input.unsavedSettings.value.map(findFieldSection)))

  watch(activeSection, (section) => {
    if (!import.meta.client) return
    const address = new URL(window.location.href)
    address.searchParams.set('section', section)
    window.history.replaceState(window.history.state, '', `${address.pathname}${address.search}${address.hash}`)
  })

  // A refused save: show the first group that has something to fix (when the open one has nothing)
  watch(() => Object.keys(input.fieldErrors.value), (fields) => {
    const sections = fields.map(findFieldSection)
    if (sections.length && !sections.includes(activeSection.value)) activeSection.value = sections[0]!
  })

  onBeforeRouteLeave(async () => {
    if (!input.hasUnsavedChanges.value) return true
    return await requestConfirmation({
      title: translate('admin.settings.leaveTitle'), message: translate('admin.settings.leaveMessage'),
      confirmLabel: translate('admin.settings.leaveConfirm'), isDanger: true,
    })
  })

  return { activeSection, errorCounts, unsavedSections }
}
