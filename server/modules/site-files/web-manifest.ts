import { TUNING } from '#shared/config/tuning'
import { THEME_COLORS } from '#shared/constants/app'
import { PAGE_PATHS } from '#shared/constants/routes'
import type { LocaleCode } from '#shared/i18n/locale-codes'
import { getLanguage, getLocaleProfile } from '#shared/i18n/locale-profiles'
import { createTranslator } from '#shared/i18n/translate'
import { getSiteText } from '#server/core/config/site-links'
import { buildAssetUrl } from '../storage/file-addresses'

/** The installable app's manifest, in the requester's language. */
export interface ManifestIcon {
  src: string
  sizes: string
  type: string
  purpose: 'any' | 'maskable' | 'monochrome'
}

export interface ManifestShortcut {
  name: string
  url: string
  icons: ManifestIcon[]
}

export interface WebManifest {
  id: string
  name: string
  short_name: string
  description: string
  lang: string
  dir: 'ltr'
  start_url: string
  scope: string
  display: 'standalone'
  display_override: string[]
  orientation: 'any'
  background_color: string
  theme_color: string
  categories: string[]
  launch_handler: { client_mode: string[] }
  handle_links: 'preferred'
  edge_side_panel: { preferred_width: number }
  prefer_related_applications: false
  icons: ManifestIcon[]
  shortcuts: ManifestShortcut[]
}

const SHORT_NAME_MAX_LENGTH = TUNING.serverModulesSiteFilesWebManifest.SHORT_NAME_MAX_LENGTH

function buildIcon(name: string, size: number, purpose: ManifestIcon['purpose']): ManifestIcon {
  return { src: buildAssetUrl(name), sizes: `${size}x${size}`, type: 'image/png', purpose }
}

/**
 * 16.11.0: "admin" gives the icons with the admin's gear (the page links it while the admin is signed in, so the app
 * installed from there shows the gear); the monochrome icon stays the same.
 */
export type ManifestVariant = 'member' | 'admin'

export function buildWebManifest(locale: LocaleCode, variant: ManifestVariant = 'member'): WebManifest {
  const translate = createTranslator(locale)
  const site = getSiteText(getLanguage(locale))
  const prefix = variant === 'admin' ? 'admin-' : ''
  const appIcon = [buildIcon(`${prefix}icon-192.png`, 192, 'any')]
  return {
    id: '/',
    name: site.name,
    short_name: site.name.length <= SHORT_NAME_MAX_LENGTH ? site.name : translate('meta.appShort'),
    description: site.description,
    lang: getLocaleProfile(locale).bcp47,
    dir: 'ltr',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: '#fbf7f0',
    theme_color: THEME_COLORS.light,
    categories: ['lifestyle', 'shopping', 'productivity'],
    launch_handler: { client_mode: ['navigate-existing', 'auto'] },
    handle_links: 'preferred',
    edge_side_panel: { preferred_width: 420 },
    prefer_related_applications: false,
    icons: [
      buildIcon(`${prefix}icon-32.png`, 32, 'any'), buildIcon(`${prefix}icon-192.png`, 192, 'any'), buildIcon(`${prefix}icon-512.png`, 512, 'any'),
      buildIcon(`${prefix}maskable-512.png`, 512, 'maskable'), buildIcon('monochrome-512.png', 512, 'monochrome'),
      variant === 'admin'
        ? { src: buildAssetUrl('admin-favicon.svg'), sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        : { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: [
      { name: translate('nav.myList'), url: PAGE_PATHS.myList, icons: appIcon },
      { name: translate('nav.reservations'), url: PAGE_PATHS.reservations, icons: appIcon },
    ],
  }
}
