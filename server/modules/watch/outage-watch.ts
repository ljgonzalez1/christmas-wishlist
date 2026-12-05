import { WATCH } from '#shared/config/watch'
import type { ProblemKind } from '#shared/domain/problem-kinds'
import { logger } from '#server/core/logging/logger'
import type { OutageWatcher } from '../mail/messages/outage-mails'
import { canSendWatchMail, recordWatchMail } from './mail-budget'
import { canDeliverOutageMail, sendOutageMail, sendRecoveryMail } from './outage-notifier'

/** Result of one check: healthy, or the technical reason it failed (one line per route tried). */
export interface ProbeOutcome {
  isHealthy: boolean
  technical: string
}

export interface OutageWatchDefinition {
  /** Key of this watch's own e-mail budget */
  watchId: string
  kind: ProblemKind
  watcher: OutageWatcher
  /** Extra condition before mailing (the sentinel waits until setup finished long enough ago) */
  isMailingActive: () => Promise<boolean>
  /** After an outage ends (the database is back, so it can be written to the admin's log) */
  onRecovered?: (failingSince: Date, recoveredAt: Date, technical: string) => Promise<void>
}

export interface OutageWatch {
  recordOutcome(outcome: ProbeOutcome): Promise<void>
}

/**
 * Turns check results into e-mails: an outage starts after a few failed checks in a row, is mailed whenever this
 * watch's budget allows (24 a day, one an hour by default), and its end is mailed once if the start was.
 * The budget counts attempts, so a broken mail server is not retried every minute.
 */
export function createOutageWatch(definition: OutageWatchDefinition): OutageWatch {
  let failures = 0
  let failingSince: Date | null = null
  let failureTimes: Date[] = []
  let lastTechnical = ''
  let wasMailed = false

  async function isMailAllowed(now: Date): Promise<boolean> {
    return await definition.isMailingActive() && await canDeliverOutageMail() && await canSendWatchMail(definition.watchId, now.getTime())
  }

  async function notifyOutage(now: Date, since: Date): Promise<void> {
    if (failures < WATCH.failuresBeforeOutage || !(await isMailAllowed(now))) return
    await recordWatchMail(definition.watchId, now.getTime())
    wasMailed = true
    await sendOutageMail({ kind: definition.kind, watcher: definition.watcher, failures, failingSince: since, failureTimes, technical: lastTechnical })
  }

  async function handleFailure(technical: string, now: Date): Promise<void> {
    failures += 1
    const since = failingSince ?? now
    failingSince = since
    if (failureTimes.length < WATCH.failureTimesListed) failureTimes = [...failureTimes, now]
    lastTechnical = technical
    if (failures === WATCH.failuresBeforeOutage) logger.error('outage detected', { watch: definition.watchId, technical })
    await notifyOutage(now, since)
  }

  async function notifyRecovery(since: Date, now: Date): Promise<void> {
    if (!(await isMailAllowed(now))) return
    await recordWatchMail(definition.watchId, now.getTime())
    await sendRecoveryMail(definition.kind, since, now)
  }

  async function handleRecovery(now: Date): Promise<void> {
    const since = failingSince
    const wasOutage = failures >= WATCH.failuresBeforeOutage
    const shouldMailRecovery = wasMailed
    const technical = lastTechnical
    failures = 0
    failingSince = null
    failureTimes = []
    wasMailed = false
    if (!since || !wasOutage) return
    logger.info('outage over', { watch: definition.watchId, since: since.toISOString() })
    await definition.onRecovered?.(since, now, technical)
    if (shouldMailRecovery) await notifyRecovery(since, now)
  }

  return {
    async recordOutcome(outcome: ProbeOutcome): Promise<void> {
      const now = new Date()
      if (outcome.isHealthy) await handleRecovery(now)
      else await handleFailure(outcome.technical, now)
    },
  }
}
