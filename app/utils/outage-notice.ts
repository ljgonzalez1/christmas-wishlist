/**
 * The offline and maintenance messages open ONCE per outage: the first page that finds the site read-only shows it,
 * every other page (full loads from the saved copies, other tabs, the app opened again) only the thin bar. Kept on
 * the device (localStorage) for a few hours; a maintenance message the admin changed counts as new.
 */
export type OutageKind = 'offline' | 'maintenance'

export interface OutageMarks {
  offline?: { shownAt: number }
  maintenance?: { shownAt: number, message: string }
}

const STORAGE_KEY = 'ln-outage-notices'
/** After this long a new outage opens the message again */
export const NOTICE_RESHOW_AFTER_MS = 3 * 60 * 60_000

export function isNoticeDue(marks: OutageMarks, kind: OutageKind, message: string, now: number): boolean {
  const mark = marks[kind]
  if (!mark || now - mark.shownAt >= NOTICE_RESHOW_AFTER_MS || mark.shownAt > now) return true
  return kind === 'maintenance' && marks.maintenance?.message !== message
}

export function markNoticeShown(marks: OutageMarks, kind: OutageKind, message: string, now: number): OutageMarks {
  return kind === 'maintenance' ? { ...marks, maintenance: { shownAt: now, message } } : { ...marks, offline: { shownAt: now } }
}

export function readOutageMarks(storage: Pick<Storage, 'getItem'> | null): OutageMarks {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? parsed as OutageMarks : {}
  }
  catch {
    return {}
  }
}

export function saveOutageMarks(storage: Pick<Storage, 'setItem'> | null, marks: OutageMarks): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(marks))
  }
  catch { /* storage unavailable or full: this page only */ }
}

/** localStorage when the browser allows it (private modes and some embedded views throw). */
export function findDeviceStorage(): Storage | null {
  try {
    return window.localStorage
  }
  catch {
    return null
  }
}
