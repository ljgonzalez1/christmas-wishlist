import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LOTTIE_ICONS } from '../../shared/constants/lottie-icons'
import { es } from '../../shared/i18n/messages/es'
import { en } from '../../shared/i18n/messages/en'
import { siteSettingsSchema } from '../../shared/validation/admin-site'
import {
  countSectionErrors, DEFAULT_SETTINGS_SECTION, findFieldSection, hasOwnSaving, readSettingsSection, SETTING_FIELD_SECTIONS,
  SETTINGS_SECTION_ICONS, SETTINGS_SECTIONS,
} from '../../app/utils/settings-sections'

/** 16.10.1: the admin's settings in small groups, and pickers whose words no longer break. */
describe('the settings groups', () => {
  it('opens the group named in the address, or the first one', () => {
    expect(readSettingsSection('privacy')).toBe('privacy')
    expect(readSettingsSection('connectivity')).toBe('connectivity')
    expect(readSettingsSection('nope')).toBe(DEFAULT_SETTINGS_SECTION)
    expect(readSettingsSection(['privacy'])).toBe(DEFAULT_SETTINGS_SECTION)
    expect(readSettingsSection(undefined)).toBe('general')
  })

  it('places every setting the server knows in one group (none falls back by accident)', () => {
    const settingNames = Object.keys(siteSettingsSchema.shape)
    expect(settingNames.filter(name => !(name in SETTING_FIELD_SECTIONS))).toEqual([])
    expect(Object.keys(SETTING_FIELD_SECTIONS).filter(name => !settingNames.includes(name))).toEqual([])
    const groupsWithFields = new Set(Object.values(SETTING_FIELD_SECTIONS))
    expect(SETTINGS_SECTIONS.filter(section => !groupsWithFields.has(section) && !hasOwnSaving(section))).toEqual([])
  })

  it('finds the group of a nested field and counts the messages of each group', () => {
    expect(findFieldSection('connectivity.slowMs')).toBe('connectivity')
    expect(findFieldSection('giftFieldModes.item.link')).toBe('giftFields')
    expect(findFieldSection('amountLimits.maximum')).toBe('amounts')
    expect(countSectionErrors({ 'eventDate': 'x', 'connectivity.slowMs': 'y', 'connectivity.retryMs': 'z' })).toEqual({ general: 1, connectivity: 2 })
    expect(countSectionErrors({})).toEqual({})
  })

  it('only the reminders keep their own save button', () => {
    expect(SETTINGS_SECTIONS.filter(hasOwnSaving)).toEqual(['reminders'])
  })

  it('has an existing icon and a short label in both languages for every group', () => {
    for (const section of SETTINGS_SECTIONS) {
      expect(LOTTIE_ICONS).toContain(SETTINGS_SECTION_ICONS[section])
      expect(es.admin.settings.sections[section].tab.length).toBeLessThanOrEqual(14)
      expect(en.admin.settings.sections[section].tab.length).toBeLessThanOrEqual(16)
    }
  })

  it('explains "Recommended" next to the other field modes', () => {
    expect(es.admin.settings.sections.giftFields.lead).toContain('Recomendado')
    expect(en.admin.settings.sections.giftFields.lead).toContain('Recommended')
  })
})

describe('the pickers no longer break their words', () => {
  const read = (path: string) => readFileSync(new URL(`../../app/components/${path}`, import.meta.url), 'utf8')

  it('keeps each choice on one line, without hyphens', () => {
    // 16.13.1: both pickers are made of the shared segmented control
    const control = read('ui/SegmentedChoice.vue')
    expect(control).toContain('whitespace-nowrap')
    expect(control).toContain('hyphens-none')
    for (const picker of ['admin/FieldModePicker.vue', 'admin/EditRulePicker.vue']) expect(read(picker)).toContain('<SegmentedChoice')
  })

  it('shows one kind of gift at a time instead of three narrow columns', () => {
    for (const editor of ['admin/GiftFieldModesEditor.vue', 'admin/GiftEditRulesEditor.vue']) {
      const source = read(editor)
      expect(source).toContain('<SegmentedTabs')
      expect(source).not.toMatch(/lg:grid-cols-3|md:grid-cols-3/)
    }
  })

  it('the settings page shows one group at a time and saves them all from one bar', () => {
    const page = readFileSync(new URL('../../app/pages/admin/settings.vue', import.meta.url), 'utf8')
    expect(page).toContain('<SettingsSectionTabs')
    expect(page).toContain('<SettingsSaveBar')
    expect(page.match(/<SettingsGroup\b/g)?.length).toBe(SETTINGS_SECTIONS.length - 1)
    expect(page).not.toMatch(/v-if="activeSection/)
  })
})
