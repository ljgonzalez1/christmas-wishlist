import type { Ref } from 'vue'
import { TUNING } from '#shared/config/tuning'

/**
 * A photo that sharpens without ever blinking (16.10.2). Its sizes are stacked: the smallest one shows first; the next
 * one is put ON TOP, invisible, and starts loading only when the one below has finished; once it is loaded and decoded
 * it fades in quickly, and only when it is fully visible is the layer below removed. Then the next size, and so on up
 * to the view's own (lists 256, a gift's details 1024, the zoom the whole photo, 4096).
 * 16.11.0: always the whole climb from the smallest size, however fast it goes (sizes the device already has load at
 * once): a large size is never the first thing to draw (decoding 4096 px straight away kept the zoom empty).
 * The server's HTML and the first render in the browser use the smallest size (no hydration difference).
 * 16.11.2: a size that fails (a busy server, a lost packet) is asked for once more a moment later before it is
 * skipped; the next one is never let in in its place half-downloaded (PhotoLayers shows only complete sizes).
 */
export type LayerState = 'loading' | 'fading' | 'shown'

export interface PhotoLayer {
  url: string
  /** Its place among the sizes (0: the smallest) */
  tier: number
  state: LayerState
}

const FADE_MS = TUNING.appComposablesPhotoLayers.FADE_MS
/** A size that failed is asked for again once, this much later */
const RETRY_MS = 1200
const RETRY_MARK = '#again'

export function usePhotoLayers(root: Ref<HTMLElement | null>, readTiers: () => readonly string[]) {
  const tiers = computed(() => readTiers().filter(Boolean))
  const layers = ref<PhotoLayer[]>([])
  /** Not a single size could be loaded: the caller shows its default picture */
  const hasFailed = ref(false)
  let round = 0
  const timers = new Set<ReturnType<typeof setTimeout>>()
  /** Sizes already asked for twice (by address, without the retry mark) */
  const retried = new Set<string>()

  function startOver(): void {
    round++
    retried.clear()
    timers.forEach(clearTimeout)
    timers.clear()
    hasFailed.value = false
    const first = tiers.value[0]
    layers.value = first ? [{ url: first, tier: 0, state: 'loading' }] : []
  }

  /** The next size goes on top only when the top one is fully shown. */
  function loadNextSize(): void {
    const top = layers.value.at(-1)
    if (!top || top.state !== 'shown') return
    const url = tiers.value[top.tier + 1]
    if (url) layers.value = [...layers.value, { url, tier: top.tier + 1, state: 'loading' }]
  }

  function replaceLayer(target: PhotoLayer, changes: Partial<PhotoLayer>): PhotoLayer | null {
    const current = layers.value.find(layer => layer.url === target.url)
    if (!current) return null
    const updated = { ...current, ...changes }
    layers.value = layers.value.map(layer => (layer === current ? updated : layer))
    return updated
  }

  /** A size finished loading: the bottom one is simply there; one on top fades in, then the ones below go. */
  async function receiveLoad(layer: PhotoLayer, element: HTMLImageElement): Promise<void> {
    const thisRound = round
    if (layers.value[0]?.url === layer.url) {
      replaceLayer(layer, { state: 'shown' })
      loadNextSize()
      return
    }
    await element.decode().catch(() => undefined)
    if (thisRound !== round || !replaceLayer(layer, { state: 'fading' })) return
    const timer = setTimeout(() => {
      timers.delete(timer)
      if (thisRound !== round) return
      layers.value = layers.value.filter(other => other.tier >= layer.tier)
      replaceLayer(layer, { state: 'shown' })
      loadNextSize()
    }, FADE_MS)
    timers.add(timer)
  }

  /** The same size once more (a new element: the address with a mark the network never sees). */
  function retryLayer(layer: PhotoLayer, address: string): void {
    const thisRound = round
    retried.add(address)
    const timer = setTimeout(() => {
      timers.delete(timer)
      if (thisRound !== round) return
      layers.value = layers.value.map(other => (other.url === layer.url ? { ...other, url: `${address}${RETRY_MARK}`, state: 'loading' } : other))
    }, RETRY_MS)
    timers.add(timer)
  }

  /** A size that cannot be loaded twice is dropped: the one below stays and the climb goes on with the next size. */
  function receiveError(layer: PhotoLayer): void {
    const address = layer.url.split(RETRY_MARK)[0]!
    if (!retried.has(address)) {
      retryLayer(layer, address)
      return
    }
    layers.value = layers.value.filter(other => other.url !== layer.url)
    const next = layer.tier + 1
    const url = tiers.value[next]
    const top = layers.value.at(-1)
    if (top && top.state !== 'shown') return
    if (url) layers.value = [...layers.value, { url, tier: next, state: 'loading' }]
    else if (!layers.value.length) hasFailed.value = true
  }

  onMounted(() => {
    // The server's picture may have loaded (or failed) before the page came alive: its event is gone. 16.11.2: the
    // preview drawn under it (data-preview) is not a size.
    const first = layers.value[0]
    const element = root.value?.querySelector<HTMLImageElement>('img:not([data-preview])')
    if (!first || !element?.complete) return
    if (element.naturalWidth > 0) void receiveLoad(first, element)
    else receiveError(first)
  })
  onBeforeUnmount(() => {
    round++
    timers.forEach(clearTimeout)
  })
  watch(tiers, (list, previous) => {
    if (list.join('|') !== previous.join('|')) startOver()
  })
  startOver()

  return { layers, hasFailed, receiveLoad, receiveError }
}
