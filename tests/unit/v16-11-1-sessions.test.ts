import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TUNING } from '../../shared/config/tuning'
import { siteIdentitySchema } from '../../shared/validation/admin-site'
import { isKnownDeployment, setCurrentDeployment } from '../../server/core/deployment/deployment-identity'
import { isAiCrawler } from '../../server/modules/site-files/bot-detection'
import { isOpenDuringMaintenance } from '../../app/utils/maintenance-access'

/** 16.11.1: sessions never ended by mistake, the tree once, photos little by little, AI crawlers optional. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

describe('16.11.1 sessions are not ended by mistake', () => {
  it('keeps the sessions of earlier deployments of this database, never another database\'s', () => {
    expect(isKnownDeployment('old')).toBe(false)
    setCurrentDeployment({ id: 'now', codeHash: 'c', schemaHash: 's', version: '16.11.1', since: new Date() }, ['before', 'older'])
    expect(isKnownDeployment('now')).toBe(true)
    expect(isKnownDeployment('before')).toBe(true)
    expect(isKnownDeployment('another-database')).toBe(false)
  })

  it('no longer revokes every session on a new deployment', () => {
    const registration = read('server/core/deployment/deployment-registration.ts')
    expect(registration).not.toContain('revokeAllSessions')
    expect(registration).toContain('listDeploymentIds')
    expect(read('server/core/security/session-token.ts')).toContain('isKnownDeployment(dep)')
    expect(read('server/core/security/purpose-token.ts')).toContain('isKnownDeployment(payload.dep)')
  })

  it('judges no cookie while the server is still starting', () => {
    const middleware = read('server/middleware/04.session.ts')
    expect(middleware.indexOf('waitForStartup')).toBeLessThan(middleware.indexOf('findAuthentication(event)'))
  })

  it('answers "maintenance" to a session check during a backup, never "no session"', () => {
    expect(read('server/modules/auth/session-queries.ts')).toContain('if (!auth && isBackupGateActive() && readSessionCredential(event)) throw createGateMaintenanceError()')
  })

  it('forgets a session in the browser only on the server\'s own answer', () => {
    const session = read('app/composables/session.ts')
    expect(session).toContain('error.status === UNAUTHORIZED_STATUS')
    expect(session).not.toContain('error.status < SERVER_ERROR_STATUS')
    const reactions = read('app/composables/api-failure-reactions.ts')
    expect(reactions).toContain('APP_EVENTS.sessionRejected')
    expect(reactions).not.toContain('forgetLostSession')
    expect(read('app/plugins/12.session-sync.client.ts')).toContain('if (await refreshSession()) await endLostSession()')
  })

  it('keeps a session without "keep me signed in" alive through reloads, offline and maintenance', () => {
    expect(TUNING.serverModulesAuthSessionService.SHORT_SESSION_IDLE_MINUTES).toBe(12 * 60)
    expect(TUNING.serverModulesAuthSessionService.CLOSING_GRACE_SECONDS).toBe(180)
    expect(isOpenDuringMaintenance('/auth/keepalive')).toBe(true)
    const lifetime = read('app/plugins/10.session-lifetime.client.ts')
    expect(lifetime).toContain('if (connection.value !== \'offline\') sendClosing()')
    expect(lifetime).toContain('window.addEventListener(\'online\', keepSessionAlive)')
    expect(read('server/assets/sw-template.txt')).toContain('auth\\/handoff|auth\\/session)')
  })

  it('keeps the tab\'s mark (and the tree) when a new deployment clears the browser\'s storage', () => {
    expect(read('app/utils/deployment-watcher.ts')).toContain('purgeSiteData([TAB_MARK_KEY, SPLASH_SEEN_KEY])')
  })

  it('signs out one device at a time, or every device from the profile', () => {
    expect(read('server/modules/auth/sign-out-service.ts')).toContain('await revokeSession(getDatabase(), auth.sessionId)')
    expect(read('server/api/v1/me/sessions/all.delete.ts')).toContain('revokeEveryDeviceSession')
    expect(read('app/components/settings/SessionsSection.vue')).toContain('translate(\'settings.closeAll\')')
    expect(read('app/utils/session-tabs.ts')).toContain('announceSignOutToTabs')
  })
})

describe('16.11.1 the tree shows once', () => {
  it('plays once and holds its last frame instead of looping', () => {
    const splash = read('app/utils/splash-screen.ts')
    expect(splash).not.toContain('loop: true')
    expect(splash).toContain('const holdFrame = loading.to - 1')
    const plugin = read('app/plugins/00.splash.client.ts')
    expect(plugin).toContain('isFirstOfVisit ? startSplashTree')
    expect(plugin).toContain('if (!isFirstOfVisit) root.querySelector(\'.ln-stage\')?.remove()')
  })
})

describe('16.11.1 photos load little by little', () => {
  it('keeps the photos across deployments and downloads only the copies in the background', () => {
    expect(read('app/utils/site-storage.ts')).toContain('deleteCaches(name => name !== PHOTO_CACHE)')
    expect(read('server/assets/sw-template.txt')).toContain('filter(function (name) { return name !== CDN })')
    // 16.13.0: the whole photo too, now that every size really exists (it comes last)
    expect(read('server/modules/images/offline-photos.ts')).toContain('listPhotoTierUrls(url, FIRST_PHOTO_TIER, \'full\')')
  })
})

describe('16.11.1 search engines and AI crawlers, each optional', () => {
  it('keeps the AI switch off for settings saved before it existed', () => {
    const saved = { name: { es: 'Lista', en: 'List' }, description: { es: 'Familia', en: 'Family' }, indexable: true, blockBots: true }
    const parsed = siteIdentitySchema.safeParse(saved)
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.data.allowAi).toBe(false)
  })

  it('knows the AI crawlers apart from the search engines', () => {
    expect(isAiCrawler('Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)')).toBe(true)
    expect(isAiCrawler('Mozilla/5.0 (compatible; ClaudeBot/1.0)')).toBe(true)
    expect(isAiCrawler('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(false)
    expect(isAiCrawler(undefined)).toBe(false)
  })

  it('tells AI crawlers no unless allowed', () => {
    const files = read('server/modules/site-files/crawler-files.ts')
    expect(files).toContain('const aiGroups = isAiAllowed() ? [] :')
    expect(files).toContain('if (!isAiAllowed()) return buildPrivateNotice()')
    expect(read('server/middleware/02.robots.ts')).toContain('isAiCrawler(userAgent)')
    expect(read('app/app.vue')).toContain('\'index, follow, max-image-preview:large, noai, noimageai\'')
  })
})
