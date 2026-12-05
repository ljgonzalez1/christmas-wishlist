import { isWithinBudget } from '#shared/domain/mail-budget'
import { readWatchState, writeWatchState } from './watch-state-file'

/**
 * One e-mail budget per watch (24 a day, one per hour by default), independent from every other budget and from the
 * problem digest. Only the send times of the last 24 hours are kept.
 */
const DAY_MS = 86_400_000
const BUDGET_FILE = 'mail-budgets'

type BudgetBook = Record<string, number[]>

function readBudgetBook(value: unknown): BudgetBook {
  if (!value || typeof value !== 'object') return {}
  const entries = Object.entries(value as Record<string, unknown>)
    .map(([watchId, times]) => [watchId, Array.isArray(times) ? times.filter((time): time is number => typeof time === 'number') : []] as const)
  return Object.fromEntries(entries)
}

function listRecentSends(book: BudgetBook, watchId: string, now: number): number[] {
  return (book[watchId] ?? []).filter(time => now - time < DAY_MS)
}

export async function canSendWatchMail(watchId: string, now: number): Promise<boolean> {
  const book = readBudgetBook(await readWatchState(BUDGET_FILE))
  return isWithinBudget(listRecentSends(book, watchId, now), now)
}

let pendingUpdate: Promise<void> = Promise.resolve()

async function appendSend(watchId: string, now: number): Promise<void> {
  const book = readBudgetBook(await readWatchState(BUDGET_FILE))
  await writeWatchState(BUDGET_FILE, { ...book, [watchId]: [...listRecentSends(book, watchId, now), now] })
}

/** Updates are queued: several watches of one process share the file and must not overwrite each other. */
export async function recordWatchMail(watchId: string, now: number): Promise<void> {
  const update = pendingUpdate.then(() => appendSend(watchId, now))
  pendingUpdate = update.catch(() => {})
  await update
}
