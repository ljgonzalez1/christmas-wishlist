import { describe, expect, it } from 'vitest'
import { forgetSnapshots, readSnapshot } from '../../app/utils/data-snapshots'

/** 16.13.1: the editor's undo (Memento), the page data kept by query (SWR) and writes applied once (idempotency). */
const globals = globalThis as Record<string, unknown>
globals.ref = (value: unknown) => ({ value })
globals.shallowRef = globals.ref
globals.computed = (read: () => unknown) => ({
  get value() {
    return read()
  },
})
const states = new Map<string, { value: unknown }>()
globals.useState = (key: string, create: () => unknown) => states.get(key) ?? states.set(key, { value: create() }).get(key)
globals.useNuxtApp = () => ({ isHydrating: false })

async function openEditor() {
  const { usePhotoEditor } = await import('../../app/composables/photo-editor')
  const editor = usePhotoEditor()
  editor.startWith({ width: 4000, height: 3000 })
  return editor
}

describe('16.13.1 the editor\'s undo brings back the whole state', () => {
  it('16:9, turn, undo: the crop and the chosen shape come back together', async () => {
    const editor = await openEditor()
    editor.chooseShape('16:9')
    const crop = editor.edit.value.crop
    editor.rotate(1)
    expect(editor.shapeKey.value).toBe('9:16')
    editor.restorePrevious()
    expect(editor.shapeKey.value).toBe('16:9')
    expect(editor.edit.value.crop).toEqual(crop)
  })

  it('16:9, reset, undo: the shape comes back too', async () => {
    const editor = await openEditor()
    editor.chooseShape('16:9')
    editor.reset()
    expect(editor.shapeKey.value).toBe('free')
    editor.restorePrevious()
    expect(editor.shapeKey.value).toBe('16:9')
  })

  it('free, then a fixed shape, undo: free again', async () => {
    const editor = await openEditor()
    editor.chooseShape('4:3')
    editor.restorePrevious()
    expect(editor.shapeKey.value).toBe('free')
    expect(editor.canUndo.value).toBe(false)
  })

  it('a drag after undo keeps the shape that came back', async () => {
    const editor = await openEditor()
    editor.chooseShape('1:1')
    editor.rotate(1)
    editor.restorePrevious()
    editor.beginCropDrag()
    editor.moveCropDrag('se', { x: -0.2, y: -0.05 })
    editor.endCropDrag()
    const { width, height } = editor.edit.value.crop
    expect(Math.abs(width * 4000 - height * 3000) < 1e-6).toBe(true)
  })

  it('reset is offered for a fixed shape on an untouched photo', async () => {
    const editor = await openEditor()
    expect(editor.canReset.value).toBe(false)
    editor.chooseShape('16:9')
    editor.restorePrevious()
    expect(editor.canReset.value).toBe(false)
    editor.chooseShape('1:1')
    editor.endCropDrag()
    expect(editor.canReset.value).toBe(true)
  })
})

describe('16.13.1 page data is kept under the query that asked for it', () => {
  it('the explorer\'s signature changes with the order', async () => {
    const { describeGiftQuery } = await import('../../app/utils/gift-search-query')
    const filters = { search: '', owner: '', categoryId: null, maxPrice: null, sort: 'priority' as const }
    const first = JSON.stringify(describeGiftQuery(filters, 'tren'))
    expect(JSON.stringify(describeGiftQuery({ ...filters }, 'tren'))).toBe(first)
    expect(JSON.stringify(describeGiftQuery({ ...filters, sort: 'price_asc' }, 'tren'))).not.toBe(first)
  })

  it('an answer that arrives after the filters changed is kept under its own query, never under the new one', async () => {
    forgetSnapshots()
    const { useCachedQueryLoader } = await import('../../app/composables/cached-data')
    const answers = new Map<string, (data: string[]) => void>()
    let filter = 'A'
    const loader = useCachedQueryLoader('test-gifts', () => {
      const asked = filter
      return { signature: asked, fetch: () => new Promise<string[]>(resolve => answers.set(asked, resolve)) }
    })
    const first = loader.load()
    filter = 'B'
    const second = loader.load()
    answers.get('A')!(['from A'])
    answers.get('B')!(['from B'])
    await Promise.all([first, second])
    expect(readSnapshot<string[]>('-|test-gifts|A')).toEqual(['from A'])
    expect(readSnapshot<string[]>('-|test-gifts|B')).toEqual(['from B'])
  })
})
