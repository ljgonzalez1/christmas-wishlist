import type { QueuedProblem } from './alert-repository'

/** Who tells the admin (the mail module registers itself at start-up: core never depends on it). */
export interface AlertNotifier {
  /** Whether e-mail can reach the admin right now (SMTP configured, admin has an address). */
  isReady(): Promise<boolean>
  sendDigest(problems: QueuedProblem[]): Promise<void>
}

let notifier: AlertNotifier | null = null

export function registerAlertNotifier(alertNotifier: AlertNotifier): void {
  notifier = alertNotifier
}

export function getAlertNotifier(): AlertNotifier | null {
  return notifier
}
