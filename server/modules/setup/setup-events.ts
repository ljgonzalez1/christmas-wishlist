/**
 * The setup's last step tells the process to start what a finished site runs (timers, storage, deployment ID) and
 * waits for it: the administrator's session must carry the deployment ID, which only exists once that ran.
 */
type SetupListener = () => Promise<void> | void

const listeners: SetupListener[] = []

export function subscribeToSetupCompletion(listener: SetupListener): void {
  listeners.push(listener)
}

export async function announceSetupCompleted(): Promise<void> {
  await Promise.allSettled(listeners.splice(0).map(listener => listener()))
}
