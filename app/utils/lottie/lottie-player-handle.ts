import type { FrameSegment } from './lottie-playback'

/** What <LottiePlayer> exposes to its parent through a template ref. */
export interface LottiePlayerHandle {
  /** A named marker, an explicit frame range, or null for the default segment */
  playSegment(segment: string | FrameSegment | null, loop?: boolean): void
  stopAnimation(): void
  showFrame(frame: number): void
}
