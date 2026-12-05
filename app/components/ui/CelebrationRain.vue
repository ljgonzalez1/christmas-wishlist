<script setup lang="ts">
import { useMotion } from '~/composables/motion'

/**
 * Streamers, stars and snowflakes falling over the countdown during the 24 hours of Christmas. Purely decorative
 * (hidden from screen readers); with reduced motion they rest in place instead of falling.
 */
type PieceKind = 'streamer' | 'star' | 'snow'

interface Piece {
  id: number
  kind: PieceKind
  left: number
  delay: number
  duration: number
  size: number
  hue: string
  drift: number
}

const PIECE_COUNT = 42
const KINDS: PieceKind[] = ['streamer', 'star', 'snow']
const HUES = ['var(--color-berry-500)', 'var(--color-gold-400)', 'var(--color-pine-500)', '#ffffff', 'var(--color-gold-300)']
const { isFullMotion } = useMotion()

/** Spread evenly but irregularly (golden-ratio steps), so every visit looks the same and nothing clusters. */
function buildPieces(): Piece[] {
  return Array.from({ length: PIECE_COUNT }, (_unused, index) => {
    const spread = (index * 0.618_034) % 1
    return {
      id: index,
      kind: KINDS[index % KINDS.length] ?? 'snow',
      left: Math.round(spread * 100),
      delay: Math.round(((index * 0.37) % 1) * 9000),
      duration: 6000 + Math.round(((index * 0.53) % 1) * 6000),
      size: 8 + Math.round(((index * 0.29) % 1) * 14),
      hue: HUES[index % HUES.length] ?? '#ffffff',
      drift: Math.round((((index * 0.71) % 1) - 0.5) * 120),
    }
  })
}

const pieces = buildPieces()
</script>

<template>
  <div
    class="celebration-rain pointer-events-none absolute inset-x-0 -top-6 bottom-0 overflow-hidden"
    :class="{ 'is-still': !isFullMotion }"
    aria-hidden="true"
  >
    <span
      v-for="piece in pieces"
      :key="piece.id"
      class="celebration-piece"
      :class="`is-${piece.kind}`"
      :style="{
        'left': `${piece.left}%`,
        'animationDelay': `${piece.delay}ms`,
        'animationDuration': `${piece.duration}ms`,
        '--piece-size': `${piece.size}px`,
        '--piece-color': piece.hue,
        '--piece-drift': `${piece.drift}px`,
        'top': isFullMotion ? undefined : `${(piece.id * 23) % 90}%`,
      }"
    >{{ piece.kind === 'star' ? '★' : piece.kind === 'snow' ? '❄' : '' }}</span>
  </div>
</template>
