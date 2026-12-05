import { TUNING } from '#shared/config/tuning'
import type { LottieAnimation, LottieLayer } from './lottie-format'
import { buildTransformAttribute, computeOpacityAttribute } from './lottie-geometry'
import { buildShapeGroup } from './lottie-shapes'
import { createSvgElement, type FrameUpdater, SceneTimeline, writeOptionalAttribute } from './lottie-svg'
import { readValueAt } from './lottie-values'

const SHAPE_LAYER = TUNING.appUtilsLottieLottieScene.SHAPE_LAYER
const MAX_PARENT_DEPTH = TUNING.appUtilsLottieLottieScene.MAX_PARENT_DEPTH

export interface LottieScene {
  svg: SVGSVGElement
  animation: LottieAnimation
  renderFrame(frame: number): void
}

interface LayerWrapper {
  group: SVGElement
  layer: LottieLayer
  isOwnLayer: boolean
}

function createRootSvg(animation: LottieAnimation, title: string | null): SVGSVGElement {
  const svg = createSvgElement('svg', {
    'viewBox': `0 0 ${animation.w} ${animation.h}`,
    'width': '100%',
    'height': '100%',
    'preserveAspectRatio': 'xMidYMid meet',
    'focusable': 'false',
    'aria-hidden': title ? 'false' : 'true',
  }) as SVGSVGElement
  svg.style.overflow = 'visible'
  if (title) {
    svg.setAttribute('role', 'img')
    const titleElement = createSvgElement('title')
    titleElement.textContent = title
    svg.appendChild(titleElement)
  }
  return svg
}

/** The layer and its parents, outermost first (null layers only move their children). */
function listParentChain(layer: LottieLayer, layersByIndex: Map<number, LottieLayer>): LottieLayer[] {
  const chain: LottieLayer[] = []
  let current: LottieLayer | undefined = layer
  while (current && chain.length < MAX_PARENT_DEPTH) {
    chain.unshift(current)
    current = current.parent === undefined ? undefined : layersByIndex.get(current.parent)
  }
  return chain
}

function nestLayerGroups(svg: SVGSVGElement, layer: LottieLayer, chain: LottieLayer[]): LayerWrapper[] {
  const wrappers: LayerWrapper[] = []
  let host: SVGElement = svg
  for (const chainLayer of chain) {
    const group = createSvgElement('g')
    host.appendChild(group)
    wrappers.push({ group, layer: chainLayer, isOwnLayer: chainLayer === layer })
    host = group
  }
  return wrappers
}

function createLayerUpdater(layer: LottieLayer, wrappers: LayerWrapper[]): FrameUpdater {
  const outerGroup = wrappers[0]!.group
  return (frame) => {
    const isVisible = frame >= layer.ip && frame < layer.op
    outerGroup.setAttribute('display', isVisible ? 'inline' : 'none')
    if (!isVisible) return
    for (const wrapper of wrappers) {
      wrapper.group.setAttribute('transform', buildTransformAttribute(wrapper.layer.ks, frame))
      if (wrapper.isOwnLayer) writeOptionalAttribute(wrapper.group, 'opacity', computeOpacityAttribute(readValueAt(wrapper.layer.ks.o, frame, 100)))
    }
  }
}

/** Builds the SVG once; renderFrame() only updates what is animated. The first Lottie layer is on top. */
export function buildScene(animation: LottieAnimation, title: string | null = null): LottieScene {
  const svg = createRootSvg(animation, title)
  const layersByIndex = new Map(animation.layers.map(layer => [layer.ind, layer]))
  const timeline = new SceneTimeline()
  for (const layer of [...animation.layers].reverse()) {
    if (layer.ty !== SHAPE_LAYER || layer.hd) continue
    const wrappers = nestLayerGroups(svg, layer, listParentChain(layer, layersByIndex))
    buildShapeGroup(layer.shapes ?? [], wrappers[wrappers.length - 1]!.group, timeline)
    timeline.followEveryFrame(createLayerUpdater(layer, wrappers))
  }
  const renderFrame = (frame: number) => timeline.showFrame(frame)
  renderFrame(animation.ip)
  return { svg, animation, renderFrame }
}
