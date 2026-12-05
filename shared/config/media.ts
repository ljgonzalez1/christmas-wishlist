/** The photo viewer (tap a photo → full screen with zoom and pan). */
export const MEDIA_VIEWER = {
  /** Deepest zoom (the stored photo is at most 4096 px per side, so 6× still shows real detail on a phone) */
  maxScale: 6,
  /** Zoom of a double tap / double click */
  doubleTapScale: 2.5,
  /** Two taps closer than this are a double tap */
  doubleTapMs: 300,
  /** Ctrl/⌘ + wheel (and trackpad pinch) sensitivity */
  wheelZoomSpeed: 0.0025,
  keyboardZoomStep: 1.25,
  keyboardPanPx: 48,
} as const
