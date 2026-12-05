import { getDatabase } from '#server/core/database/connection'
import { describeError, logger } from '#server/core/logging/logger'
import { isBackgroundPaused, trackBackgroundWork } from '#server/core/async/background-pause'
import { runInBackgroundLane } from '../images/image-work'
import { getSiteSettings } from '../settings/site-settings-service'
import { claimNextArtJob, postponeArtJob, queueOutdatedArt, type ArtJob } from './art-repository'
import { FAILURE_RETRY_SECONDS, pickRetryDelay, type ArtRules } from './art-plan'
import { drawArtJob } from './art-drawing'
import { hasArtDirectory } from './card-art-files'
import { computeArtVersion, drawSharedPicture } from './shared-pictures'

/**
 * The background job that draws the money and gift card pictures: on its own, one gift at a time and with a pause
 * between gifts, so drawing (seconds of CPU each) never crowds out the requests. Woken when a gift needs it, and
 * every minute anyway (a gift queued by another process, a retry that is due). Several processes share the queue
 * through leases. Nobody is told anything: lists pick the new pictures up by themselves (see art-version).
 */
const SWEEP_INTERVAL_MS = 60_000
const PAUSE_BETWEEN_GIFTS_MS = 400
/** Longer than any drawing (reading a site has its own time limits): a crashed process frees its gift after it */
const LEASE_SECONDS = 300
let running: Promise<void> | null = null
let isRerunRequested = false
let isStopped = false

async function readArtRules(): Promise<ArtRules> {
  const settings = await getSiteSettings()
  return { cardBranding: settings.cardBranding, cardCatalog: settings.cardCatalog, linkMode: settings.giftFieldModes.giftcard.link }
}

function pause(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds).unref())
}

async function runJob(job: ArtJob): Promise<void> {
  try {
    await drawArtJob(job, await readArtRules())
  }
  catch (error) {
    const delay = pickRetryDelay(FAILURE_RETRY_SECONDS, job.attempts)
    logger.warn('gift picture not drawn', { giftId: job.giftId, attempt: job.attempts + 1, retryInSeconds: delay, error: describeError(error) })
    await postponeArtJob(getDatabase(), job, delay)
  }
}

async function drawPending(): Promise<void> {
  // The shared pictures first: a new gift then gets its picture the moment it is created
  await drawSharedPicture('giftcard')
  await drawSharedPicture('money')
  while (!isStopped && !isBackgroundPaused()) {
    const job = await claimNextArtJob(getDatabase(), LEASE_SECONDS)
    if (!job) return
    await runJob(job)
    await pause(PAUSE_BETWEEN_GIFTS_MS)
  }
}

/** Wakes the job (a no-op while it runs: it goes round once more when it finishes). */
export function requestArtDrawing(): void {
  if (isStopped || !hasArtDirectory() || isBackgroundPaused()) return
  if (running) {
    isRerunRequested = true
    return
  }
  running = trackBackgroundWork(runInBackgroundLane(drawPending))
    .catch(error => logger.warn('gift pictures: drawing stopped (tried again in a minute)', { error: describeError(error) }))
    .finally(() => {
      running = null
      if (isRerunRequested) {
        isRerunRequested = false
        requestArtDrawing()
      }
    })
}

/** @returns the sweep timer, so the process can stop it on shutdown */
export function startArtDrawing(): NodeJS.Timeout {
  if (!hasArtDirectory()) logger.error('the card-art folder is missing (CARD_ART_DIR): money and gift cards get no picture')
  computeArtVersion()
    .then(version => queueOutdatedArt(getDatabase(), version))
    .catch(error => logger.warn('gift pictures: start-up check failed', { error: describeError(error) }))
    .finally(requestArtDrawing)
  const timer = setInterval(requestArtDrawing, SWEEP_INTERVAL_MS)
  timer.unref()
  return timer
}

export function stopArtDrawing(): void {
  isStopped = true
}
