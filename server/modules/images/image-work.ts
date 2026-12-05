import { AsyncLocalStorage } from 'node:async_hooks'
import { TUNING } from '#shared/config/tuning'

/**
 * Image work (sharp) holds one thread of Node's pool for its whole run, a few seconds for a large picture, and that
 * pool also serves the file reads, DNS lookups and password hashing of every request. So only a few pictures are
 * worked on at once: MAX_REQUEST_JOBS for requests (uploads, a member's default picture) and MAX_BACKGROUND_JOBS for
 * the background job (money and gift card pictures). Both always leave threads free for the requests themselves.
 */
export type ImageLane = 'request' | 'background'

const POOL_SIZE = Number(process.env.UV_THREADPOOL_SIZE) || 4
/** The threads that always stay free for everything else */
const KEPT_FREE_THREADS = TUNING.serverModulesImagesImageWork.KEPT_FREE_THREADS
const MAX_REQUEST_JOBS = Math.max(1, Math.min(TUNING.serverModulesImagesImageWork.MAX_REQUEST_JOBS, POOL_SIZE - KEPT_FREE_THREADS - 1))
const MAX_BACKGROUND_JOBS = TUNING.serverModulesImagesImageWork.MAX_BACKGROUND_JOBS

class WorkSlots {
  private active = 0
  private readonly waiting: (() => void)[] = []

  constructor(private readonly limit: number) {}

  private takeSlot(): Promise<void> {
    if (this.active < this.limit) {
      this.active++
      return Promise.resolve()
    }
    return new Promise(resolve => this.waiting.push(resolve))
  }

  /** The slot goes straight to the next one waiting (the count stays), else it is freed. */
  private release(): void {
    const next = this.waiting.shift()
    if (next) next()
    else this.active--
  }

  async run<TResult>(work: () => Promise<TResult>): Promise<TResult> {
    await this.takeSlot()
    try {
      return await work()
    }
    finally {
      this.release()
    }
  }

  describe(): { active: number, waiting: number, limit: number } {
    return { active: this.active, waiting: this.waiting.length, limit: this.limit }
  }
}

interface LaneState {
  lane: ImageLane
  /** Already inside a slot: nested image work runs in it (waiting for a second slot could wait forever) */
  isHoldingSlot: boolean
}

const slots: Record<ImageLane, WorkSlots> = { request: new WorkSlots(MAX_REQUEST_JOBS), background: new WorkSlots(MAX_BACKGROUND_JOBS) }
const laneStore = new AsyncLocalStorage<LaneState>()

/** Everything `task` does with images counts as background work (the picture job wraps each gift in it). */
export function runInBackgroundLane<TResult>(task: () => Promise<TResult>): Promise<TResult> {
  return laneStore.run({ lane: 'background', isHoldingSlot: false }, task)
}

/** One sharp pipeline, run when its lane has a free slot. Keep it to the image work itself (no network, no database). */
export function runImageWork<TResult>(work: () => Promise<TResult>): Promise<TResult> {
  const state = laneStore.getStore()
  if (state?.isHoldingSlot) return work()
  const lane = state?.lane ?? 'request'
  return slots[lane].run(() => laneStore.run({ lane, isHoldingSlot: true }, work))
}

/** For the health page and the tests. */
export function describeImageWork(): Record<ImageLane, { active: number, waiting: number, limit: number }> {
  return { request: slots.request.describe(), background: slots.background.describe() }
}
