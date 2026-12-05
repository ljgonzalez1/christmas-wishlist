import { TUNING } from '#shared/config/tuning'
import type { WorkerAnswer, WorkerJobKind, WorkerRequest, WorkerResponse } from './worker-messages'

interface WorkerJob {
  worker: Worker | null
  failure: string | null
  pending: Map<number, (answer: WorkerAnswer) => void>
  /** The first answer includes downloading the library or dictionary */
  isWarm: boolean
  /** Requests answer in order: each one's time limit starts when the previous one is done */
  turn: Promise<void>
  /** The newest request: an older one still waiting for its turn is dropped (its password changed meanwhile) */
  latestRequestId: number
}

const WARM_TIMEOUT_MS = TUNING.appUtilsPasswordWorkerPool.WARM_TIMEOUT_MS
const COLD_TIMEOUT_MS = TUNING.appUtilsPasswordWorkerPool.COLD_TIMEOUT_MS
const jobs = new Map<WorkerJobKind, WorkerJob>()
let lastRequestId = 0
/** The API addresses in priority order (the lists and the Pwned proxy are API routes), set by the page */
let apiBases: string[] = []

export function setWorkerApiBases(bases: readonly string[]): void {
  apiBases = [...bases]
}

function settleAll(job: WorkerJob, answer: WorkerAnswer): void {
  for (const settle of job.pending.values()) settle(answer)
  job.pending.clear()
}

function startWorker(kind: WorkerJobKind, job: WorkerJob): void {
  job.isWarm = false
  try {
    const worker = new Worker(new URL('../../workers/password.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.type !== 'result') return
      job.isWarm = true
      const settle = job.pending.get(event.data.requestId)
      job.pending.delete(event.data.requestId)
      settle?.({ engine: event.data.engine, check: event.data.check })
    }
    worker.onerror = (event) => {
      job.failure = event.message || 'worker error'
      settleAll(job, {})
    }
    worker.postMessage({ type: 'init', kind, apiBases } satisfies WorkerRequest)
    job.worker = worker
  }
  catch (error) {
    job.failure = error instanceof Error ? error.message : String(error)
  }
}

/** One worker per job, started on first use and shared by the whole page. */
function findOrStartJob(kind: WorkerJobKind): WorkerJob {
  const existing = jobs.get(kind)
  if (existing) return existing
  const job: WorkerJob = { worker: null, failure: null, pending: new Map(), isWarm: false, turn: Promise.resolve(), latestRequestId: 0 }
  jobs.set(kind, job)
  startWorker(kind, job)
  return job
}

/** Why a job gave no answer (null when it simply timed out). */
export function readJobFailure(kind: WorkerJobKind): string | null {
  return jobs.get(kind)?.failure ?? null
}

/**
 * A worker that did not answer in time may be stuck in a long computation: it is replaced by a fresh one, so the
 * next request does not wait behind it.
 */
function restartWorker(kind: WorkerJobKind, job: WorkerJob): void {
  job.worker?.terminate()
  job.worker = null
  settleAll(job, {})
  startWorker(kind, job)
}

/** One request, once it is its turn: the time limit only counts the worker's own work on it. */
function runRequest(kind: WorkerJobKind, job: WorkerJob, requestId: number, password: string, userInputs: string[]): Promise<WorkerAnswer> {
  const worker = job.worker
  if (!worker || job.failure) return Promise.resolve({})
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      job.pending.delete(requestId)
      resolve({})
      restartWorker(kind, job)
    }, job.isWarm ? WARM_TIMEOUT_MS : COLD_TIMEOUT_MS)
    job.pending.set(requestId, (answer) => {
      clearTimeout(timer)
      resolve(answer)
    })
    worker.postMessage({ type: 'evaluate', requestId, password, userInputs: [...userInputs] } satisfies WorkerRequest)
  })
}

/** Asks one worker; resolves with an empty answer when it failed, took too long or a newer request replaced it. */
export function askWorker(kind: WorkerJobKind, password: string, userInputs: string[]): Promise<WorkerAnswer> {
  const job = findOrStartJob(kind)
  if (!job.worker || job.failure) return Promise.resolve({})
  const requestId = ++lastRequestId
  job.latestRequestId = requestId
  const answer = job.turn.then(() => (job.latestRequestId === requestId ? runRequest(kind, job, requestId, password, userInputs) : {}))
  job.turn = answer.then(() => undefined, () => undefined)
  return answer
}
