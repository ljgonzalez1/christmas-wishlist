/**
 * The process's background work (cleanup, reminders, pictures, push, alerts…) held still while a backup or a
 * restore freezes the database (16.7.0). A pause always carries its own end: even if whoever paused never releases
 * (a stuck job, a bug), the work starts again by itself at that moment, so nothing stays stopped for good.
 */
let pausedUntil = 0
const runningWork = new Set<Promise<unknown>>()

export function isBackgroundPaused(now = Date.now()): boolean {
  return now < pausedUntil
}

/** Holds the background work until `untilMs` (an instant), or until released. */
export function pauseBackground(untilMs: number): void {
  pausedUntil = Math.max(Date.now(), untilMs)
}

export function releaseBackground(): void {
  pausedUntil = 0
}

/** Counts a piece of background work as running until it settles (the freeze waits for them to finish). */
export function trackBackgroundWork<TResult>(work: Promise<TResult>): Promise<TResult> {
  runningWork.add(work)
  const forget = (): void => {
    runningWork.delete(work)
  }
  work.then(forget, forget)
  return work
}

export function countBackgroundWork(): number {
  return runningWork.size
}

/** Waits (at most `timeoutMs`) for the running background work to finish. @returns whether it all finished */
export async function waitForBackgroundIdle(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (runningWork.size > 0) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) return false
    await Promise.race([Promise.allSettled([...runningWork]), new Promise(resolve => setTimeout(resolve, Math.min(remaining, 250)).unref())])
  }
  return true
}
