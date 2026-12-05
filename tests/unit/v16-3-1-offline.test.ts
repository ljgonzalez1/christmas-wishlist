import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ApiError, NETWORK_FAILURE_STATUS } from '../../app/services/api/api-error'
import { isNoticeDue, markNoticeShown, NOTICE_RESHOW_AFTER_MS, readOutageMarks, saveOutageMarks, type OutageMarks } from '../../app/utils/outage-notice'

const NOW = 1_800_000_000_000

function buildMemoryStorage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) }
}

describe('the offline and maintenance messages open once per outage', () => {
  it('opens the first time, then only the thin bar for that outage (other pages, tabs, the app opened again)', () => {
    let marks: OutageMarks = {}
    expect(isNoticeDue(marks, 'offline', '', NOW)).toBe(true)
    marks = markNoticeShown(marks, 'offline', '', NOW)
    expect(isNoticeDue(marks, 'offline', '', NOW + 60_000)).toBe(false)
    expect(isNoticeDue(marks, 'offline', '', NOW + NOTICE_RESHOW_AFTER_MS)).toBe(true)
    // Maintenance is its own outage
    expect(isNoticeDue(marks, 'maintenance', 'Volvemos a las 18:00', NOW)).toBe(true)
  })

  it('opens again for maintenance only when the admin changes its message', () => {
    const marks = markNoticeShown({}, 'maintenance', 'Volvemos a las 18:00', NOW)
    expect(isNoticeDue(marks, 'maintenance', 'Volvemos a las 18:00', NOW + 1000)).toBe(false)
    expect(isNoticeDue(marks, 'maintenance', 'Volvemos a las 20:00', NOW + 1000)).toBe(true)
  })

  it('a clock that went back, broken storage or no storage never hide the message for good', () => {
    expect(isNoticeDue(markNoticeShown({}, 'offline', '', NOW), 'offline', '', NOW - 1)).toBe(true)
    const broken = { getItem: () => '{not json' }
    expect(readOutageMarks(broken)).toEqual({})
    expect(readOutageMarks(null)).toEqual({})
    const storage = buildMemoryStorage()
    saveOutageMarks(storage, markNoticeShown({}, 'offline', '', NOW))
    expect(isNoticeDue(readOutageMarks(storage), 'offline', '', NOW + 1)).toBe(false)
  })
})

describe('offline or in maintenance the page keeps what it already shows', () => {
  const build = (status: number, code: string | null) => new ApiError({ status, code, message: '', fieldErrors: {}, details: {} })

  it('knows when nothing new can come from the server', () => {
    expect(build(NETWORK_FAILURE_STATUS, null).isUnreachable()).toBe(true)
    expect(build(504, 'errors.offlineNoCopy').isUnreachable()).toBe(true)
    expect(build(503, 'errors.maintenance').isUnreachable()).toBe(true)
    expect(build(404, 'errors.giftNotFound').isUnreachable()).toBe(false)
    expect(build(403, 'errors.forbidden').isUnreachable()).toBe(false)
  })
})

describe('the message never blocks the page', () => {
  const css = readFileSync('app/assets/css/main.css', 'utf8')
  const banner = readFileSync('app/components/layout/ConnectivityBanner.vue', 'utf8')

  it('only the card takes taps, at the bottom; the bar moves the page down instead of covering it', () => {
    expect(css).toMatch(/\.ln-connection-dock \{[^}]*pointer-events: none/)
    expect(css).toMatch(/\.ln-connection-card \{[^}]*pointer-events: auto/)
    expect(css).toMatch(/body:has\(\.ln-connection-bar\) \{ padding-top: 1\.15rem/)
    expect(banner).toMatch(/isNoticeDue\(/)
  })

  it('photos saved on the device outlive a new version of the site', () => {
    const worker = readFileSync('server/assets/sw-template.txt', 'utf8')
    expect(worker).toMatch(/const CDN = 'ln-media'/)
    expect(worker.match(/!name\.startsWith\(PREFIX\) && name !== CDN/g)?.length).toBe(2)
  })
})
