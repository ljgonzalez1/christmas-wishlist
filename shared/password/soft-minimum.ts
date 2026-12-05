export interface WeightedScore {
  score: number
  weight: number
}

/**
 * Soft minimum: S = Σ bᵢ·sᵢ·e^(−λ(sᵢ−s_min)) / Σ bᵢ·e^(−λ(sᵢ−s_min)). Neither an average nor the plain minimum:
 * the lowest scores weigh much more. Weight 0 = ignored. null when there is nothing to combine.
 */
export function computeSoftMinimum(scores: WeightedScore[], lambda: number): number | null {
  const usable = scores.filter(entry => Number.isFinite(entry.score) && Number.isFinite(entry.weight) && entry.weight > 0)
  if (!usable.length) return null
  const lowest = Math.min(...usable.map(entry => entry.score))
  let weightedSum = 0
  let weightSum = 0
  for (const { score, weight } of usable) {
    const factor = weight * Math.exp(-lambda * (score - lowest))
    weightedSum += factor * score
    weightSum += factor
  }
  return weightSum > 0 ? Math.round(Math.min(100, Math.max(0, weightedSum / weightSum)) * 100) / 100 : null
}
