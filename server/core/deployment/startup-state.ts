/** Start-up state shared by the bootstrap plugin and the request pipeline. */
let isComplete = false
let pendingStartup: Promise<void> | null = null

export function trackStartup(startup: Promise<void>): void {
  pendingStartup = startup.then(() => {
    isComplete = true
  })
  // A failed start-up is reported by the bootstrap itself; waiters only need to know it did not finish
  pendingStartup.catch(() => {})
}

export function isStartupComplete(): boolean {
  return isComplete
}

/** Whether the start-up finished successfully within the timeout. */
export async function waitForStartup(timeoutMs = 60_000): Promise<boolean> {
  if (isComplete) return true
  if (!pendingStartup) return false
  const timeout = new Promise<boolean>(resolve => setTimeout(() => resolve(false), timeoutMs).unref())
  return await Promise.race([pendingStartup.then(() => true, () => false), timeout])
}
