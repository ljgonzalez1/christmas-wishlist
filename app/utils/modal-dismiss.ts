/**
 * When a press outside a modal closes it (16.11.0). With a mouse (or a pen) there is an invisible margin around the
 * modal where a click does nothing, so a click that misses a button by a little never closes it; a tap with a finger
 * outside closes it as before. The press must also BEGIN outside (selecting text and letting go outside never closes).
 * The ✕ and Esc always close it.
 */
export interface PanelBox {
  left: number
  top: number
  right: number
  bottom: number
}

export interface ViewportSize {
  width: number
  height: number
}

const MARGIN_SHARE = 0.12
const MARGIN_MIN_PX = 64
const MARGIN_MAX_PX = 160

/** The protected margin for this kind of pointer: none for touch; for a mouse 12 % of the shorter side (64–160 px). */
export function measureProtectedMargin(pointerType: string, viewport: ViewportSize): number {
  if (pointerType === 'touch') return 0
  return Math.round(Math.min(MARGIN_MAX_PX, Math.max(MARGIN_MIN_PX, Math.min(viewport.width, viewport.height) * MARGIN_SHARE)))
}

/** Beyond the modal and its protected margin. */
export function isBeyondProtectedZone(point: { x: number, y: number }, panel: PanelBox, margin: number): boolean {
  return point.x < panel.left - margin || point.x > panel.right + margin || point.y < panel.top - margin || point.y > panel.bottom + margin
}

/** How long closing fades (both the modal and the blurred layer): instant when animations are off or reduced. */
export function measureCloseDuration(root: { classList: DOMTokenList } | null, prefersReducedMotion: boolean): number {
  if (!root) return 0
  const classes = root.classList
  if (classes.contains('motion-off') || classes.contains('motion-reduced')) return 0
  if (classes.contains('motion-auto') && prefersReducedMotion) return 0
  return MODAL_CLOSE_MS
}

/** Quick, but not abrupt */
export const MODAL_CLOSE_MS = 220
