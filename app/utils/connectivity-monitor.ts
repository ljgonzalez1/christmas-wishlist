import type { ConnectivitySettings } from '#shared/domain/connectivity-settings'
import type { ProbeResult } from './connectivity-probe'

export type MonitoredState = 'online' | 'offline' | 'maintenance'
export type MonitoredCause = 'network' | 'server'
export type MonitorNotice = 'slow' | 'unstableNetwork' | 'unstableServer'

export interface MonitorDependencies {
  probe(): Promise<ProbeResult>
  readSettings(): ConnectivitySettings
  /** Admins (and impersonation sessions) keep working during maintenance */
  isMaintenanceExempt(): boolean
  now(): number
  schedule(callback: () => void, delayMs: number): unknown
  cancel(timer: unknown): void
  changeState(state: MonitoredState, cause: MonitoredCause, previous: MonitoredState): void
  showNotice(notice: MonitorNotice): void
}

/** Two failures this close together mean the connection is really unstable (one alone is noise) */
const UNSTABLE_WINDOW_MS = 20_000
/** While offline, checks slow down to at most this pause (short: the site comes back soon after the connection) */
const MAX_OFFLINE_PAUSE_MS = 10_000
/** During maintenance only the health check runs, this often */
export const MAINTENANCE_POLL_MS = 10_000
const RECOVERY_GRACE_MS = 20_000

/**
 * The connection rules, without the browser: a failed request starts checks (the admin's number of attempts, the
 * admin's pause apart); when every attempt fails the site goes offline, otherwise a repeated problem is announced
 * briefly, telling the person's network apart from the server. Slow answers are announced at most once per the
 * admin's interval. Maintenance holds until the health check says it ended.
 */
export class ConnectivityMonitor {
  state: MonitoredState = 'online'
  private cause: MonitoredCause = 'network'
  private failedChecks = 0
  private timer: unknown = null
  private isChecking = false
  private lastFailureAt = Number.NEGATIVE_INFINITY
  private lastServerTroubleAt = Number.NEGATIVE_INFINITY
  private lastSlowNoticeAt = Number.NEGATIVE_INFINITY
  /** Right after a cut the requests that waited finish late: not a slow link */
  private recoveredAt = Number.NEGATIVE_INFINITY
  private isUnstable = false

  constructor(private readonly dependencies: MonitorDependencies) {}

  /** A request got no answer at all (or timed out). */
  reportNetworkFailure(): void {
    const now = this.dependencies.now()
    if (now - this.lastFailureAt < UNSTABLE_WINDOW_MS) this.isUnstable = true
    this.lastFailureAt = now
    this.startChecks()
  }

  /** The server answered with an error that is its own (5xx, not maintenance). */
  reportServerTrouble(): void {
    const now = this.dependencies.now()
    const isRepeated = now - this.lastServerTroubleAt < UNSTABLE_WINDOW_MS
    this.lastServerTroubleAt = now
    if (isRepeated && this.state === 'online') this.dependencies.showNotice('unstableServer')
  }

  /** How long an answer took (requests and checks). */
  reportResponseTime(elapsedMs: number): void {
    const settings = this.dependencies.readSettings()
    if (elapsedMs < settings.slowMs || this.state !== 'online') return
    const now = this.dependencies.now()
    if (now - this.recoveredAt < RECOVERY_GRACE_MS) return
    if (now - this.lastSlowNoticeAt < settings.slowNoticeMinutes * 60_000) return
    this.lastSlowNoticeAt = now
    this.dependencies.showNotice('slow')
  }

  /** A request or the settings said the site is closed for maintenance. */
  reportMaintenance(): void {
    if (this.dependencies.isMaintenanceExempt()) return
    this.moveTo('maintenance', 'server')
    this.scheduleCheck(MAINTENANCE_POLL_MS)
  }

  /**
   * The session became one that keeps working during maintenance (the admin signed in, 16.4.1): the page is usable
   * again at once. Nothing "came back": the site is still closed to members, so no recovery is announced.
   */
  releaseForExemptSession(): void {
    if (this.state !== 'maintenance') return
    this.stop()
    this.state = 'online'
    this.dependencies.changeState('online', this.cause, 'online')
  }

  /** The browser says the network interface came back, or the page became visible again. */
  checkNow(): void {
    if (this.state !== 'online' && !this.isChecking) this.scheduleCheck(0)
  }

  /** A page opened from the saved copies starts where the previous one was (its own checks then take over). */
  restoreSavedState(state: 'offline' | 'maintenance'): void {
    if (state === 'maintenance') return this.reportMaintenance()
    const { offlineRetries } = this.dependencies.readSettings()
    this.failedChecks = offlineRetries
    this.moveTo('offline', 'network')
  }

  /**
   * One check right away (a page that may have come from the saved copies, a reload, the tab shown again). 16.13.0:
   * also when the next one is already planned (offline or in maintenance it would wait for it): that one is moved
   * here; nothing only while a check is running.
   */
  async verifyNow(): Promise<void> {
    if (this.isChecking) return
    this.stop()
    await this.check()
  }

  startChecks(): void {
    if (this.timer !== null || this.isChecking || this.state === 'maintenance') return
    if (this.state === 'online') this.failedChecks = 0
    const { offlineRetrySeconds } = this.dependencies.readSettings()
    this.scheduleCheck(offlineRetrySeconds * 1000)
  }

  stop(): void {
    if (this.timer !== null) this.dependencies.cancel(this.timer)
    this.timer = null
  }

  private scheduleCheck(delayMs: number): void {
    this.stop()
    this.timer = this.dependencies.schedule(() => {
      this.timer = null
      void this.check()
    }, delayMs)
  }

  private async check(): Promise<void> {
    this.isChecking = true
    const result = await this.dependencies.probe().finally(() => (this.isChecking = false))
    if (result.outcome === 'maintenance') return this.reportMaintenance()
    if (result.outcome === 'up') return this.restoreOnline(result.elapsedMs)
    this.failedChecks++
    const settings = this.dependencies.readSettings()
    const cause: MonitoredCause = result.outcome === 'serverDown' ? 'server' : 'network'
    if (this.state !== 'offline' && this.failedChecks >= settings.offlineRetries) this.moveTo('offline', cause)
    else if (this.state === 'offline' && cause !== this.cause) this.moveTo('offline', cause)
    const base = settings.offlineRetrySeconds * 1000
    const pause = this.state === 'offline' ? Math.min(MAX_OFFLINE_PAUSE_MS, base * 2 ** Math.max(0, this.failedChecks - settings.offlineRetries)) : base
    this.scheduleCheck(pause)
  }

  private restoreOnline(elapsedMs: number): void {
    // Two failed requests close together, or a failed check: a real (if passing) problem of the person's network
    const wasTroubled = this.state === 'online' && (this.isUnstable || this.failedChecks > 0)
    this.failedChecks = 0
    this.isUnstable = false
    if (this.state !== 'online') {
      this.recoveredAt = this.dependencies.now()
      this.moveTo('online', this.cause)
    }
    else if (wasTroubled) this.dependencies.showNotice('unstableNetwork')
    this.reportResponseTime(elapsedMs)
  }

  private moveTo(state: MonitoredState, cause: MonitoredCause): void {
    const previous = this.state
    if (previous === state && this.cause === cause) return
    this.state = state
    this.cause = cause
    this.dependencies.changeState(state, cause, previous)
  }
}
