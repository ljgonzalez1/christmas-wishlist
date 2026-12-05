import { describe, expect, it } from 'vitest'
import { DEFAULT_CONNECTIVITY } from '../../shared/domain/connectivity-settings'
import { ConnectivityMonitor, MAINTENANCE_POLL_MS, type MonitorNotice, type MonitoredState } from '../../app/utils/connectivity-monitor'
import type { ProbeOutcome } from '../../app/utils/connectivity-probe'

/** A fake clock and probe: each scheduled check runs when the test advances time. */
function createHarness(outcomes: ProbeOutcome[], options: { isExempt?: boolean, elapsedMs?: number } = {}) {
  let now = 0
  let timers: { at: number, callback: () => void }[] = []
  const states: { state: MonitoredState, cause: string }[] = []
  const notices: MonitorNotice[] = []
  const monitor = new ConnectivityMonitor({
    probe: async () => ({ outcome: outcomes.shift() ?? 'up', elapsedMs: options.elapsedMs ?? 20 }),
    readSettings: () => DEFAULT_CONNECTIVITY,
    isMaintenanceExempt: () => options.isExempt ?? false,
    now: () => now,
    schedule: (callback, delayMs) => {
      const timer = { at: now + delayMs, callback }
      timers.push(timer)
      return timer
    },
    cancel: (timer) => {
      timers = timers.filter(entry => entry !== timer)
    },
    changeState: (state, cause) => states.push({ state, cause }),
    showNotice: notice => notices.push(notice),
  })
  async function advance(milliseconds: number): Promise<void> {
    const until = now + milliseconds
    for (;;) {
      const next = timers.filter(timer => timer.at <= until).sort((first, second) => first.at - second.at)[0]
      if (!next) break
      timers = timers.filter(timer => timer !== next)
      now = next.at
      next.callback()
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    now = until
  }
  return { monitor, states, notices, advance }
}

describe('connection monitor', () => {
  it('goes offline only after the admin’s number of failed checks, the admin’s seconds apart', async () => {
    const { monitor, states, advance } = createHarness(['unreachable', 'unreachable', 'unreachable'])
    monitor.reportNetworkFailure()
    await advance(2 * 3000)
    expect(states).toEqual([])
    await advance(3000)
    expect(states).toEqual([{ state: 'offline', cause: 'network' }])
  })

  it('tells the server’s side apart from the person’s network', async () => {
    const { monitor, states, advance } = createHarness(['serverDown', 'serverDown', 'serverDown'])
    monitor.reportNetworkFailure()
    await advance(9000)
    expect(states.at(-1)).toEqual({ state: 'offline', cause: 'server' })
  })

  it('comes back online when a check passes', async () => {
    const { monitor, states, advance } = createHarness(['unreachable', 'unreachable', 'unreachable', 'unreachable', 'up'])
    monitor.reportNetworkFailure()
    await advance(60_000)
    expect(states.map(entry => entry.state)).toEqual(['offline', 'online'])
  })

  it('announces a passing problem briefly only when it really repeats', async () => {
    const single = createHarness(['up'])
    single.monitor.reportNetworkFailure()
    await single.advance(5000)
    expect(single.notices).toEqual([])
    const repeated = createHarness(['up'])
    repeated.monitor.reportNetworkFailure()
    repeated.monitor.reportNetworkFailure()
    await repeated.advance(5000)
    expect(repeated.notices).toEqual(['unstableNetwork'])
    expect(repeated.states).toEqual([])
  })

  it('warns about a slow link at most once per the admin’s minutes', () => {
    const { monitor, notices } = createHarness([])
    monitor.reportResponseTime(6000)
    monitor.reportResponseTime(7000)
    monitor.reportResponseTime(Number.POSITIVE_INFINITY)
    expect(notices).toEqual(['slow'])
  })

  it('holds maintenance until the health check says it ended (admins are never held)', async () => {
    const { monitor, states, advance } = createHarness(['maintenance', 'up'])
    monitor.reportMaintenance()
    await advance(MAINTENANCE_POLL_MS)
    expect(states.map(entry => entry.state)).toEqual(['maintenance'])
    await advance(MAINTENANCE_POLL_MS)
    expect(states.map(entry => entry.state)).toEqual(['maintenance', 'online'])
    const admin = createHarness([], { isExempt: true })
    admin.monitor.reportMaintenance()
    expect(admin.states).toEqual([])
  })
})
