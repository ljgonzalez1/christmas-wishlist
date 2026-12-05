import type { EngineDetail } from '../evaluation-types'

/** Native metric of one engine for one password. */
export interface EngineReading {
  native: number
  detail: EngineDetail
}

/** A loaded strength engine; `measure` throws on any technical problem. */
export interface StrengthEngine {
  measure(password: string, userInputs: readonly string[]): EngineReading
}
