<script setup lang="ts">
import { useAssetUrl } from '~/composables/asset-urls'
import { useMotion } from '~/composables/motion'
import type { LottieAnimation } from '~/utils/lottie/lottie-format'
import { loadAnimation } from '~/utils/lottie/lottie-loader'
import type { LottiePlayerHandle } from '~/utils/lottie/lottie-player-handle'
import { type FrameSegment, LottiePlayback } from '~/utils/lottie/lottie-playback'
import { buildScene, type LottieScene } from '~/utils/lottie/lottie-scene'

/**
 * Plays one of the site's Lottie animations with the app's own SVG renderer. `name` loads
 * lottie-<name>.json from the assets bucket; `animation` passes it directly. Decorative unless a `label` is given. With motion
 * off or reduced it shows a still frame; it pauses when out of view or when the tab is hidden. The SVG is created
 * after mounting inside an empty element, so server rendering and hydration never see it.
 */
const props = withDefaults(defineProps<{
  name?: string
  animation?: LottieAnimation
  loop?: boolean
  autoplay?: boolean
  /** Marker to play ("loop", "open"…); default: the whole animation */
  segment?: string
  speed?: number
  label?: string
  /** Frame shown without motion ("end" = last frame of the segment) */
  still?: number | 'end'
  /** Paints every shape with the current text colour (icons that follow the theme) */
  monochrome?: boolean
}>(), { loop: true, autoplay: true, speed: 1, still: 'end', monochrome: false })
const emit = defineEmits<{ complete: [], ready: [] }>()

interface PlaybackRequest extends FrameSegment {
  loop: boolean
}

const host = ref<HTMLElement | null>(null)
const { isFullMotion } = useMotion()
const assetUrl = useAssetUrl()
let scene: LottieScene | null = null
let player: LottiePlayback | null = null
let observer: IntersectionObserver | null = null
let isInView = true
let request: PlaybackRequest | null = null

function resolveSegment(segment: string | FrameSegment | null | undefined): FrameSegment | null {
  if (!scene || !player) return null
  if (segment && typeof segment === 'object') return segment
  const named = segment ? player.findSegment(segment) : null
  return named ?? { from: scene.animation.ip, to: scene.animation.op - 1 }
}

function showStillFrame(): void {
  const segment = resolveSegment(props.segment)
  if (!player || !segment) return
  player.showFrame(props.still === 'end' ? segment.to : props.still)
}

function runRequest(): void {
  if (!player || !request) return
  if (!isFullMotion.value) {
    showStillFrame()
    if (!request.loop) emit('complete')
    return
  }
  if (!isInView || document.hidden) return
  player.play({ ...request, speed: props.speed, onComplete: () => emit('complete') })
}

const handle: LottiePlayerHandle = {
  playSegment(segment, loop = props.loop) {
    const resolved = resolveSegment(segment ?? props.segment)
    if (!resolved) return
    request = { ...resolved, loop }
    runRequest()
  },
  stopAnimation() {
    request = null
    player?.stop()
  },
  showFrame(frame) {
    player?.stop()
    player?.showFrame(frame)
  },
}
defineExpose(handle)

function paintWithCurrentColor(svg: SVGSVGElement): void {
  for (const path of Array.from(svg.querySelectorAll('path'))) {
    for (const attribute of ['fill', 'stroke']) {
      const value = path.getAttribute(attribute)
      if (value && value !== 'none') path.setAttribute(attribute, 'currentColor')
    }
  }
}

function watchVisibilityInViewport(element: HTMLElement): void {
  if (!('IntersectionObserver' in window)) return
  observer = new IntersectionObserver((entries) => {
    isInView = entries.some(entry => entry.isIntersecting)
    if (!isInView) player?.stop()
    else if (request?.loop && !player?.isPlaying) runRequest()
  })
  observer.observe(element)
}

async function mountAnimation(): Promise<void> {
  const animation = props.animation ?? (props.name ? await loadAnimation(props.name, assetUrl).catch(() => null) : null)
  const element = host.value
  if (!animation || !element) return
  scene = buildScene(animation, props.label ?? null)
  if (props.monochrome) paintWithCurrentColor(scene.svg)
  element.replaceChildren(scene.svg)
  player = new LottiePlayback(scene)
  emit('ready')
  if (props.autoplay) handle.playSegment(null)
  else showStillFrame()
  watchVisibilityInViewport(element)
}

function followTabVisibility(): void {
  if (document.hidden) player?.stop()
  else if (request?.loop) runRequest()
}

onMounted(() => {
  void mountAnimation()
  document.addEventListener('visibilitychange', followTabVisibility)
})
watch(isFullMotion, () => {
  if (request) runRequest()
})
onBeforeUnmount(() => {
  player?.stop()
  observer?.disconnect()
  document.removeEventListener('visibilitychange', followTabVisibility)
})
</script>

<template>
  <span
    ref="host"
    class="lottie inline-block"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  />
</template>
