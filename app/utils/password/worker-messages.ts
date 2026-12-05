import type { CheckId, CheckResult, EngineResult } from '#shared/password/evaluation-types'
import type { EngineId } from '#shared/password/engine-ids'

/** Each worker runs one job: a strength engine or a blocking check. */
export type WorkerJobKind = EngineId | CheckId

export type WorkerRequest
  = | { type: 'init', kind: WorkerJobKind, apiBases: string[] }
    | { type: 'evaluate', requestId: number, password: string, userInputs: string[] }

export type WorkerResponse
  = | { type: 'ready' }
    | { type: 'result', requestId: number, engine?: EngineResult, check?: CheckResult }

/** What a worker answered for one evaluation (nothing when it failed or timed out). */
export interface WorkerAnswer {
  engine?: EngineResult
  check?: CheckResult
}
