import { randomUUID } from 'node:crypto'
import type { BackupJobStatus, BackupJobType, BackupJobView, BackupLogLevel, BackupLogLine } from '#shared/contracts/backups'
import { logger } from '#server/core/logging/logger'

/**
 * The one backup or restore that may run at a time (16.7.0), held in memory: its single progress bar (steps
 * weighed by the time each is expected to take, re-weighed as real sizes become known, never going back) and its
 * log, which the admin's page reads while the site is closed. Nothing secret ever goes into the log.
 */
const MAX_LOG_LINES = 600

export interface JobStep {
  id: string
  /** Expected duration, in any unit shared by the job's steps */
  weight: number
}

interface JobState {
  view: Omit<BackupJobView, 'percent' | 'log' | 'step'>
  steps: JobStep[]
  stepIndex: number
  stepFraction: number
  shownPercent: number
  log: BackupLogLine[]
  cancelReason: string | null
}

export interface JobControl {
  readonly id: string
  log: (level: BackupLogLevel, key: string, params?: Record<string, string | number>) => void
  /** Moves to a step (later steps only); the ones skipped count as done */
  enterStep: (id: string) => void
  /** Progress inside the current step, 0–1 */
  reportFraction: (fraction: number) => void
  /** A better estimate of a step's duration (as sizes become known) */
  reweighStep: (id: string, weight: number) => void
  setClosedUntil: (instant: number | null) => void
  setBackupName: (name: string) => void
  /** Asked to stop (time limit reached): the job checks it between steps */
  cancel: (reason: string) => void
  readCancelReason: () => string | null
  finish: (status: Exclude<BackupJobStatus, 'running'>) => void
}

let current: JobState | null = null

function computePercent(state: JobState): number {
  const total = state.steps.reduce((sum, step) => sum + step.weight, 0)
  if (total <= 0) return 0
  const done = state.steps.slice(0, state.stepIndex).reduce((sum, step) => sum + step.weight, 0)
  const running = (state.steps[state.stepIndex]?.weight ?? 0) * state.stepFraction
  return Math.min(99.9, (done + running) / total * 100)
}

function refreshPercent(state: JobState): void {
  if (state.view.status !== 'running') return
  state.shownPercent = Math.max(state.shownPercent, computePercent(state))
}

export function isJobRunning(): boolean {
  return current?.view.status === 'running'
}

/** The running job, or the last one (its result stays readable until the next job). */
export function readJobView(): BackupJobView | null {
  if (!current) return null
  const step = current.steps[Math.min(current.stepIndex, current.steps.length - 1)]?.id ?? ''
  return { ...current.view, percent: Math.round(current.shownPercent * 10) / 10, step, log: [...current.log] }
}

/** Starts a job, or null when one is already running (only one at a time). */
export function startJob(type: BackupJobType, origin: 'admin' | 'schedule', steps: JobStep[]): JobControl | null {
  if (isJobRunning()) return null
  const state: JobState = {
    view: { id: randomUUID(), type, status: 'running', origin, startedAt: new Date().toISOString(), finishedAt: null, closedUntil: null, backupName: null },
    steps: steps.map(step => ({ ...step })), stepIndex: 0, stepFraction: 0, shownPercent: 0, log: [], cancelReason: null,
  }
  current = state
  const isCurrent = (): boolean => current === state
  return {
    id: state.view.id,
    log(level, key, params) {
      if (!isCurrent()) return
      state.log.push({ at: new Date().toISOString(), level, key, ...(params ? { params } : {}) })
      if (state.log.length > MAX_LOG_LINES) state.log.splice(0, state.log.length - MAX_LOG_LINES)
      const fields = { job: state.view.id, type, step: key, ...params }
      if (level === 'error') logger.error('backup job', fields)
      else if (level === 'warn') logger.warn('backup job', fields)
      else logger.info('backup job', fields)
    },
    enterStep(id) {
      const index = state.steps.findIndex(step => step.id === id)
      if (index < state.stepIndex) return
      state.stepIndex = index === -1 ? state.stepIndex : index
      state.stepFraction = 0
      refreshPercent(state)
    },
    reportFraction(fraction) {
      state.stepFraction = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0))
      refreshPercent(state)
    },
    reweighStep(id, weight) {
      const step = state.steps.find(candidate => candidate.id === id)
      if (step && Number.isFinite(weight) && weight >= 0) step.weight = weight
      refreshPercent(state)
    },
    setClosedUntil(instant) {
      state.view.closedUntil = instant === null ? null : new Date(instant).toISOString()
    },
    setBackupName(name) {
      state.view.backupName = name
    },
    cancel(reason) {
      state.cancelReason ??= reason
    },
    readCancelReason() {
      return state.cancelReason
    },
    finish(status) {
      if (state.view.status !== 'running') return
      state.view.status = status
      state.view.finishedAt = new Date().toISOString()
      state.view.closedUntil = null
      if (status === 'succeeded') state.shownPercent = 100
    },
  }
}
