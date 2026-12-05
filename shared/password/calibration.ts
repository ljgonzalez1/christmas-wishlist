import type { EngineId } from './engine-ids'

type Anchor = readonly [native: number, normalized: number]

function interpolateAnchors(value: number, anchors: readonly Anchor[]): number {
  if (!Number.isFinite(value)) return 0
  const first = anchors[0]!
  if (value <= first[0]) return first[1]
  for (let index = 1; index < anchors.length; index++) {
    const [upperNative, upperScore] = anchors[index]!
    const [lowerNative, lowerScore] = anchors[index - 1]!
    if (value <= upperNative) return lowerScore + (upperScore - lowerScore) * (value - lowerNative) / (upperNative - lowerNative)
  }
  return anchors[anchors.length - 1]![1]
}

function roundScore(score: number): number {
  return Math.round(Math.min(100, Math.max(0, score)) * 100) / 100
}

/** A password that barely meets the rules (≈10¹⁰–10¹² guesses, ≈60–80 bits) lands around medium/strong. */
const LOG10_GUESSES: readonly Anchor[] = [[0, 0], [3, 8], [6, 22], [8, 34], [10, 46], [12, 58], [14, 70], [16, 80], [18, 90], [22, 100]]
const ENTROPY_BITS: readonly Anchor[] = [[0, 0], [20, 8], [28, 15], [40, 28], [52, 40], [64, 52], [80, 66], [100, 82], [128, 100]]

/** Each engine's native metric → 0–100. */
export const CALIBRATIONS: Record<EngineId, (native: number) => number> = {
  zxcvbn_core: logGuesses => roundScore(interpolateAnchors(logGuesses, LOG10_GUESSES)),
  zxcvbn_ts: logGuesses => roundScore(interpolateAnchors(logGuesses, LOG10_GUESSES)),
  chaisser: score => roundScore(score),
  fast_entropy: bits => roundScore(interpolateAnchors(bits, ENTROPY_BITS)),
  tai: bits => roundScore(interpolateAnchors(bits, ENTROPY_BITS)),
}
