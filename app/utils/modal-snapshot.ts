/**
 * A still copy of a closing modal (16.11.0): what fades out while the dialog closes. The page usually forgets the
 * modal's data as soon as it closes; the copy keeps showing exactly what was there (typed values, ticked boxes, the
 * scroll position, drawn canvases) until it has faded, without ids or focusable parts.
 */
function copyFieldStates(source: HTMLElement, copy: HTMLElement): void {
  const sourceFields = source.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')
  const copyFields = copy.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')
  sourceFields.forEach((field, index) => {
    const target = copyFields[index]
    if (!target) return
    if (field instanceof HTMLInputElement && target instanceof HTMLInputElement && (field.type === 'checkbox' || field.type === 'radio')) target.checked = field.checked
    else if (field instanceof HTMLInputElement && field.type === 'file') return
    else target.value = field.value
  })
}

function copyCanvases(source: HTMLElement, copy: HTMLElement): void {
  const sourceCanvases = source.querySelectorAll('canvas')
  const copyCanvases = copy.querySelectorAll('canvas')
  sourceCanvases.forEach((canvas, index) => {
    try {
      copyCanvases[index]?.getContext('2d')?.drawImage(canvas, 0, 0)
    }
    catch {
      // A canvas that cannot be read (another origin, WebGL) stays blank for these few frames
    }
  })
}

interface ScrollPlace {
  index: number
  top: number
  left: number
}

/** Where every scrolled area of the modal is now (read before the modal goes: a removed element forgets it). */
function readScrollPlaces(source: HTMLElement): ScrollPlace[] {
  return [source, ...source.querySelectorAll<HTMLElement>('*')]
    .map((area, index) => ({ index, top: area.scrollTop, left: area.scrollLeft }))
    .filter(place => place.top || place.left)
}

export interface PanelSnapshot {
  copy: HTMLElement
  /** Scrolls the copy like the modal was (once the copy is in the page) */
  restoreScroll: () => void
}

export function createPanelSnapshot(panel: HTMLElement): PanelSnapshot {
  const copy = panel.cloneNode(true) as HTMLElement
  const places = readScrollPlaces(panel)
  copyFieldStates(panel, copy)
  copyCanvases(panel, copy)
  for (const element of [copy, ...copy.querySelectorAll('[id]')]) element.removeAttribute('id')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  copy.classList.add('is-snapshot')
  const restoreScroll = (): void => {
    const areas = [copy, ...copy.querySelectorAll<HTMLElement>('*')]
    for (const place of places) {
      const area = areas[place.index]
      if (!area) continue
      area.scrollTop = place.top
      area.scrollLeft = place.left
    }
  }
  return { copy, restoreScroll }
}
