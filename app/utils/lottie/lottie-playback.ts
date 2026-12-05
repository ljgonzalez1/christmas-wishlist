import { TUNING } from '#shared/config/tuning'
import type { LottieScene } from './lottie-scene'

/** Global playback rate of every animation (1 = as authored): a little calmer than authored. */
export const LOTTIE_BASE_SPEED = TUNING.appUtilsLottieLottiePlayback.LOTTIE_BASE_SPEED

export interface FrameSegment {
  from: number
  to: number
}

export interface PlayOptions {
  from?: number
  to?: number
  loop?: boolean
  /** Multiplies LOTTIE_BASE_SPEED */
  speed?: number
  onComplete?: () => void
}

interface ActivePlayback {
  segment: FrameSegment
  loop: boolean
  framesPerMillisecond: number
  onComplete: (() => void) | null
  startedAt: number
}

/** Plays a scene with requestAnimationFrame, time based: a slow device skips frames instead of slowing down. */
export class LottiePlayback {
  private animationFrameId = 0
  private active: ActivePlayback | null = null

  constructor(private readonly scene: LottieScene) {}

  /** A named marker of the animation ("intro", "loading"…), or null. */
  findSegment(name: string): FrameSegment | null {
    const { markers } = this.scene.animation
    const marker = markers?.find(candidate => candidate.cm === name)
    return marker ? { from: marker.tm, to: marker.tm + marker.dr } : null
  }

  get isPlaying(): boolean {
    return this.active !== null
  }

  play(options: PlayOptions = {}): void {
    this.stop()
    const animation = this.scene.animation
    this.active = {
      segment: { from: options.from ?? animation.ip, to: options.to ?? animation.op },
      loop: options.loop ?? false,
      framesPerMillisecond: (animation.fr / 1000) * (options.speed ?? 1) * LOTTIE_BASE_SPEED,
      onComplete: options.onComplete ?? null,
      startedAt: 0,
    }
    this.animationFrameId = requestAnimationFrame(timestamp => this.advance(timestamp))
  }

  showFrame(frame: number): void {
    this.scene.renderFrame(frame)
  }

  stop(): void {
    this.active = null
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId)
    this.animationFrameId = 0
  }

  private finish(playback: ActivePlayback): void {
    this.showFrame(playback.segment.to)
    this.active = null
    playback.onComplete?.()
  }

  private advance(timestamp: number): void {
    const playback = this.active
    if (!playback) return
    if (!playback.startedAt) playback.startedAt = timestamp
    const { from, to } = playback.segment
    const length = Math.abs(to - from)
    let elapsedFrames = (timestamp - playback.startedAt) * playback.framesPerMillisecond
    if (elapsedFrames >= length) {
      if (!playback.loop || length <= 0) return this.finish(playback)
      elapsedFrames %= length
    }
    this.showFrame(from + Math.sign(to - from || 1) * elapsedFrames)
    this.animationFrameId = requestAnimationFrame(nextTimestamp => this.advance(nextTimestamp))
  }
}
