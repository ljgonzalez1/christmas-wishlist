import type { SystemAlertView } from './admin'

/** The rolling log and the problem log of Administration → System. */

/** One file of the rolling log: the current one or a rotated archive (.tar.gz). */
export interface LogFileView {
  name: string
  bytes: number
  modifiedAt: string
  isCurrent: boolean
}

export interface LogFilesInfo {
  files: LogFileView[]
  bytes: number
}

/** A copy of a log file on the photo address, under a random uuid (valid until `expiresAt`). */
export interface LogCopyView {
  name: string
  bytes: number
  /** Opens it in the browser (an archive downloads anyway) */
  url: string
  /** The same, always as a download */
  downloadUrl: string
  expiresAt: string
}

/** The log lines of one problem: each occurrence with the lines around it, oldest first. */
export interface ProblemLogView {
  entries: { lines: string[] }[]
  /** The files read (the current one first) */
  files: string[]
  /** Every file of the log was read (otherwise only the newest ones) */
  isComplete: boolean
}

export interface SystemAlertDetail {
  alert: SystemAlertView
  /** Where, when, and the stack of the last occurrence */
  detail: string
  log: ProblemLogView
}
