import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAGE_PATHS } from '../../shared/constants/routes'
import { DEFAULT_CONNECTIVITY } from '../../shared/domain/connectivity-settings'
import { TUNING } from '../../shared/config/tuning'
import { buildMaintenancePath, isSitePath } from '../../app/utils/access-rules'
import { ConnectivityMonitor, MAINTENANCE_POLL_MS } from '../../app/utils/connectivity-monitor'

/** 16.13.0: photos without background, a spinner, the editor in the form, maintenance like offline, everything kept. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

describe('16.13.0 photos on screen', () => {
  it('puts a backdrop of the theme under every picture, fades the preview once covered and turns a spinner meanwhile', () => {
    const layers = read('app/components/ui/PhotoLayers.vue')
    expect(layers).toContain('class="ln-photo-backdrop"')
    expect(layers).toContain('isCovered ? \'opacity-0\' : \'opacity-100\'')
    expect(layers).toContain('v-if="!isCovered && !hasFailed"')
    const css = read('app/assets/css/main.css')
    expect(css).toContain(':root { --photo-backdrop: rgb(246 239 228 / 0.85);')
    expect(css).toContain('.dark { --photo-backdrop: rgb(6 11 20 / 0.85); }')
    expect(css).toContain('backdrop-filter: blur(28px)')
    expect(read('app/components/ui/ImageLightbox.vue')).toContain('bg-[var(--photo-backdrop)]')
    // The climb drops every smaller size once the larger one is shown (16.10.2, unchanged)
    expect(read('app/composables/photo-layers.ts')).toContain('layers.value = layers.value.filter(other => other.tier >= layer.tier)')
  })
})

describe('16.13.0 the photo editor in the forms', () => {
  it('replaces the slider cropper: no slider is left in the photo tools', () => {
    expect(read('app/components/media/ImagePicker.vue')).toContain('<PhotoEditor')
    for (const file of ['PhotoEditor', 'PhotoEditorOptions', 'PhotoEditorTools', 'AvatarCropper', 'ZoomButtons']) {
      expect(read(`app/components/media/${file}.vue`)).not.toContain('type="range"')
    }
  })

  it('edits any saved photo of the gift, downloaded whole, never while read-only (behaviour: v16-13-1-editing)', () => {
    const set = read('app/components/gift/gallery/GiftPhotoSet.vue')
    expect(set).toContain('@click="editing.startEditing(slot.key)"')
    expect(set).toContain(':disabled="isReadOnly || openingKey !== null"')
    expect(read('app/utils/image/photo-download.ts')).toContain('fetch(buildPhotoTierUrl(url, \'full\'), { mode: \'cors\', credentials: \'omit\' })')
  })

  it('makes edited photos of 8192 px and the server accepts them', () => {
    expect(read('app/utils/image/photo-edit-export.ts')).toContain('export const EDITED_PHOTO_SIDE = 8192')
    expect(TUNING.serverModulesImagesImageProcessing.MAX_INPUT_PIXELS).toBe(8192 * 8192)
  })
})

describe('16.13.0 maintenance works like offline', () => {
  it('remembers the page asked, only of this site', () => {
    expect(buildMaintenancePath('/me/ana?tab=1')).toBe(`${PAGE_PATHS.maintenance}?next=${encodeURIComponent('/me/ana?tab=1')}`)
    expect(buildMaintenancePath(PAGE_PATHS.home)).toBe(PAGE_PATHS.maintenance)
    expect(isSitePath('//evil.example')).toBe(false)
    expect(isSitePath('/\\evil.example')).toBe(false)
    expect(isSitePath('https://evil.example')).toBe(false)
  })

  it('opens the saved copy from the maintenance page and never offers "sign out" while read-only', () => {
    const page = read('app/pages/maintenance.vue')
    expect(page).toContain('askServiceWorker<{ saved?: boolean }>({ type: \'has-page\', path: next })')
    expect(page).not.toContain('signOut')
    expect(read('server/assets/sw-template.txt')).toContain('data.type === \'has-page\'')
    expect(read('app/components/layout/AccountMenuEntry.vue')).toContain('v-else-if="canSignOut"')
    expect(read('app/components/layout/SiteMenu.vue')).toContain('v-if="account && !isReadOnly"')
  })

  it('checks at once on reload or a tab shown again, and every 10 s while offline or in maintenance', async () => {
    expect(MAINTENANCE_POLL_MS).toBe(10_000)
    expect(read('app/utils/connectivity-monitor.ts')).toContain('const MAX_OFFLINE_PAUSE_MS = 10_000')
    const plugin = read('app/plugins/07.connectivity.client.ts')
    expect(plugin).toContain('window.addEventListener(\'focus\', verifyWhenDue)')
    expect(plugin).toContain('window.addEventListener(\'pageshow\', verifyWhenDue)')
    let probes = 0
    let timers = 0
    const monitor = new ConnectivityMonitor({
      probe: async () => {
        probes++
        return { outcome: 'maintenance', elapsedMs: 5 }
      },
      readSettings: () => DEFAULT_CONNECTIVITY,
      isMaintenanceExempt: () => false,
      now: () => 0,
      schedule: () => ++timers,
      cancel: () => undefined,
      changeState: () => undefined,
      showNotice: () => undefined,
    })
    monitor.restoreSavedState('maintenance')
    await monitor.verifyNow()
    expect(probes).toBe(1)
  })
})

describe('16.13.0 everything kept on the device, and lighter checks', () => {
  it('keeps every size of every photo, the whole one last', () => {
    expect(read('server/modules/images/offline-photos.ts')).toContain('listPhotoTierUrls(url, FIRST_PHOTO_TIER, \'full\')')
  })

  it('checks the storage every 5 minutes', () => {
    expect(TUNING.systemHealth.STORAGE_CHECK_MS).toBe(300_000)
  })

  it('lets Garage log a line per request only for problems', () => {
    expect(read('docker/storage/entrypoint.sh')).toContain('export RUST_LOG="${RUST_LOG:-garage=info,garage_api_common=warn,garage_web=warn}"')
  })
})

describe('16.13.0 no photo is taken in while read-only', () => {
  it('shows a hint instead of the photo buttons, in gifts, extras and the profile', () => {
    const picker = read('app/components/media/ImagePicker.vue')
    expect(picker).toContain('if (!file || isReadOnly.value) return')
    expect(picker).toContain('{{ translate(\'crop.readOnly\') }}')
    const avatar = read('app/components/media/AvatarEditor.vue')
    expect(avatar).toContain('v-if="isReadOnly"')
    expect(avatar).toContain('{{ translate(\'crop.readOnly\') }}')
  })
})
