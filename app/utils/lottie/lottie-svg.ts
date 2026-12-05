const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/** Redraws the animated part of a scene for a frame. */
export type FrameUpdater = (frame: number) => void

export function createSvgElement(name: string, attributes: Record<string, string | number> = {}): SVGElement {
  const element = document.createElementNS(SVG_NAMESPACE, name) as SVGElement
  for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, String(value))
  return element
}

/** Sets the attribute, or removes it for null (e.g. full opacity). */
export function writeOptionalAttribute(element: SVGElement, attribute: string, value: string | null): void {
  if (value === null) element.removeAttribute(attribute)
  else element.setAttribute(attribute, value)
}

/**
 * What a scene redraws on each frame (16.13.1: one explicit collaborator handed to the builders, instead of an array
 * they filled behind the caller's back).
 */
export class SceneTimeline {
  private readonly updaters: FrameUpdater[] = []

  /** Draws the property's first frame now, and again on every frame when it is animated. */
  follow(updater: FrameUpdater, isAnimated: boolean): void {
    updater(0)
    if (isAnimated) this.updaters.push(updater)
  }

  /** Redrawn on every frame, starting with the first one shown (a layer's own movement). */
  followEveryFrame(updater: FrameUpdater): void {
    this.updaters.push(updater)
  }

  showFrame(frame: number): void {
    for (const updater of this.updaters) updater(frame)
  }
}
