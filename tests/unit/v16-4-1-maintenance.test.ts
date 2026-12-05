import { describe, expect, it } from 'vitest'
import { ApiError } from '../../app/services/api/api-error'
import { createApiClient, type RawRequestOptions } from '../../app/services/api/api-client'
import { ConnectivityMonitor, type MonitoredState } from '../../app/utils/connectivity-monitor'
import { buildLocalInputIn, convertToInstant, convertToLocalInput } from '../../app/utils/local-datetime'
import { isOpenDuringMaintenance } from '../../app/utils/maintenance-access'
import { DEFAULT_CONNECTIVITY } from '../../shared/domain/connectivity-settings'
import { isMaintenanceActive, isValidMaintenanceEnd, readMaintenanceEnd, resolveMaintenance } from '../../shared/domain/maintenance-timer'
import { siteSettingsSchema } from '../../shared/validation/admin-site'

const HOUR_MS = 3_600_000

describe('16.4.1: the admin signs in during maintenance', () => {
  it('lets signing in and out reach the server while the page is read-only for maintenance (only those)', async () => {
    expect(isOpenDuringMaintenance('/auth/login')).toBe(true)
    expect(isOpenDuringMaintenance('/auth/logout')).toBe(true)
    expect(isOpenDuringMaintenance('/gifts')).toBe(false)
    expect(isOpenDuringMaintenance('/auth/register/request')).toBe(false)

    const calls: string[] = []
    const client = createApiClient({
      fetcher: async <TResponse>(url: string, _options: RawRequestOptions): Promise<TResponse> => {
        calls.push(url)
        return { ok: true } as TResponse
      },
      buildHeaders: () => ({}),
      listBases: () => ['/api/v1'],
      describeFailure: () => new ApiError({ status: 0, code: null, message: 'failed', fieldErrors: {}, details: {} }),
      reportFailure: () => undefined,
      // What the page does in maintenance (composables/api-client.ts)
      readOfflineMessage: path => (isOpenDuringMaintenance(path) ? null : 'maintenance'),
    })
    await client.post('/auth/login', { login: 'superadmin', password: 'x', remember: false })
    await expect(client.post('/gifts', { name: 'x' })).rejects.toThrow('maintenance')
    expect(calls).toEqual(['/api/v1/auth/login'])
  })

  it('a page in maintenance becomes usable as soon as the admin is signed in, without announcing a recovery', () => {
    const access = { isExempt: false }
    const states: { state: MonitoredState, previous: MonitoredState }[] = []
    const monitor = new ConnectivityMonitor({
      probe: async () => ({ outcome: 'maintenance', elapsedMs: 10 }),
      readSettings: () => DEFAULT_CONNECTIVITY,
      isMaintenanceExempt: () => access.isExempt,
      now: () => 0,
      schedule: () => ({}),
      cancel: () => undefined,
      changeState: (state, _cause, previous) => states.push({ state, previous }),
      showNotice: () => undefined,
    })
    monitor.reportMaintenance()
    expect(monitor.state).toBe('maintenance')
    access.isExempt = true
    monitor.releaseForExemptSession()
    expect(monitor.state).toBe('online')
    // previous "online": the page does not say "maintenance is over" nor mark the site open
    expect(states.at(-1)).toEqual({ state: 'online', previous: 'online' })
    monitor.reportMaintenance()
    expect(monitor.state).toBe('online')
  })
})

describe('16.4.1: maintenance with an automatic end', () => {
  const now = Date.parse('2026-11-30T04:00:00Z')

  it('is on until its end, off from then on; without an end it lasts until turned off', () => {
    const end = readMaintenanceEnd('2026-11-30T05:00:00.000Z')
    expect(isMaintenanceActive(true, end, now)).toBe(true)
    expect(isMaintenanceActive(true, end, now + 2 * HOUR_MS)).toBe(false)
    expect(isMaintenanceActive(true, null, now + 1000 * HOUR_MS)).toBe(true)
    expect(isMaintenanceActive(false, end, now)).toBe(false)
    expect(readMaintenanceEnd('not a date')).toBeNull()
    expect(readMaintenanceEnd(42)).toBeNull()
  })

  it('every part of the server sees the same: maintenance past its end is off, with no end left', () => {
    const end = '2026-11-30T05:00:00.000Z'
    expect(resolveMaintenance(true, end, now)).toEqual({ maintenance: true, maintenanceUntil: end })
    expect(resolveMaintenance(true, end, now + 2 * HOUR_MS)).toEqual({ maintenance: false, maintenanceUntil: null })
    expect(resolveMaintenance(true, undefined, now)).toEqual({ maintenance: true, maintenanceUntil: null })
    // 16.1.1 – 16.4.0 never wrote an end: their maintenance stays exactly as it was
    expect(resolveMaintenance(true, undefined, now + 1000 * HOUR_MS).maintenance).toBe(true)
    expect(resolveMaintenance(undefined, end, now).maintenance).toBe(false)
  })

  it('takes only a future end, at most 30 days ahead (or none)', () => {
    expect(isValidMaintenanceEnd(new Date(now + HOUR_MS).toISOString(), now)).toBe(true)
    expect(isValidMaintenanceEnd(new Date(now - 1000).toISOString(), now)).toBe(false)
    expect(isValidMaintenanceEnd(new Date(now + 31 * 24 * HOUR_MS).toISOString(), now)).toBe(false)
    expect(siteSettingsSchema.safeParse({ maintenance: true, maintenanceUntil: null }).success).toBe(true)
    expect(siteSettingsSchema.safeParse({ maintenance: true, maintenanceUntil: new Date(Date.now() + HOUR_MS).toISOString() }).success).toBe(true)
    expect(siteSettingsSchema.safeParse({ maintenance: true, maintenanceUntil: '2020-01-01T00:00:00.000Z' }).success).toBe(false)
  })

  it('shows and reads the end as the admin\'s own clock', () => {
    const instant = '2026-11-30T05:30:00.000Z'
    expect(convertToInstant(convertToLocalInput(instant))).toBe(instant)
    expect(convertToLocalInput(null)).toBe('')
    expect(convertToInstant('')).toBeNull()
    expect(convertToInstant(buildLocalInputIn(90, now))).toBe(new Date(now + 90 * 60_000).toISOString())
  })
})
