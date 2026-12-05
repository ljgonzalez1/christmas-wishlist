/**
 * Height of the visible area in layout pixels (keyboard and toolbars excluded where the browser reports them). The
 * visual viewport shrinks while zoomed in; multiplied by its scale it keeps the unzoomed size, so fixed sheets do
 * not shrink (and leave the page out of place) when a phone zooms.
 */
export function readViewportHeight(): number {
  const viewport = window.visualViewport
  const visualHeight = viewport && viewport.height > 0 ? viewport.height * Math.max(1, viewport.scale || 1) : 0
  return Math.round(visualHeight > 0 ? Math.min(visualHeight, window.innerHeight || visualHeight) : window.innerHeight)
}

/**
 * iPhone, iPod and iPad (iPadOS reports itself as a Mac with touch). Every browser there is WebKit, so the same
 * workarounds apply to Safari, Chrome, Firefox, Brave or Opera on iOS and to installed web apps.
 */
export function isAppleTouchDevice(browserNavigator: Navigator): boolean {
  const isMobileApple = /iPhone|iPad|iPod/.test(browserNavigator.userAgent)
  const isDesktopClassIpad = browserNavigator.platform === 'MacIntel' && browserNavigator.maxTouchPoints > 1
  return isMobileApple || isDesktopClassIpad
}
