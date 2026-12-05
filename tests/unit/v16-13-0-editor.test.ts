import { describe, expect, it } from 'vitest'
import { createPhotoEdit, moveCrop, fitCropToRatio, isPristineEdit, measureCropPixels, flipEdit, turnPoint, planEditedSize, rotateEdit, restorePoint, type PhotoEdit } from '../../app/utils/image/photo-edit-geometry'
import { findCropHandle, placeCrop } from '../../app/utils/image/photo-edit-overlay'

/** 16.13.0 photo editor: its geometry (the drawing itself was checked in Chrome: see docs/STATUS.md). */
const isNear = (first: number, second: number): boolean => Math.abs(first - second) < 1e-9

describe('16.13.0 photo editor geometry', () => {
  it('turns and mirrors points both ways', () => {
    for (const quarterTurns of [0, 1, 2, 3] as const) {
      for (const isMirrored of [false, true]) {
        const back = restorePoint(turnPoint({ x: 0.12, y: 0.81 }, { quarterTurns, isMirrored }), { quarterTurns, isMirrored })
        expect(isNear(back.x, 0.12) && isNear(back.y, 0.81)).toBe(true)
      }
    }
    expect(turnPoint({ x: 0, y: 0 }, { quarterTurns: 1, isMirrored: false })).toEqual({ x: 1, y: 0 })
  })

  it('keeps the crop on the same part of the photo through turns and mirrors', () => {
    let edit: PhotoEdit = { ...createPhotoEdit(), crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 } }
    const marked = restorePoint({ x: 0.2, y: 0.3 }, edit)
    for (const step of [1, 1, -1, 'mirror', 1, 'mirror', -1] as const) {
      edit = step === 'mirror' ? flipEdit(edit) : rotateEdit(edit, step)
      const seen = turnPoint(marked, edit)
      expect(seen.x > edit.crop.x && seen.x < edit.crop.x + edit.crop.width && seen.y > edit.crop.y && seen.y < edit.crop.y + edit.crop.height).toBe(true)
    }
  })

  it('drags the crop with handles, inside the photo, keeping a fixed shape', () => {
    const oriented = { width: 4000, height: 3000 }
    const square = fitCropToRatio(1, oriented)
    expect(isNear(square.width * 4000, square.height * 3000)).toBe(true)
    for (const handle of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'move'] as const) {
      for (const delta of [{ x: 0.3, y: 0.2 }, { x: -0.7, y: -0.6 }, { x: 3, y: -3 }]) {
        const crop = moveCrop(square, handle, delta, 1, oriented)
        expect(crop.x >= -1e-9 && crop.y >= -1e-9 && crop.x + crop.width <= 1 + 1e-9 && crop.y + crop.height <= 1 + 1e-9).toBe(true)
        expect(isNear(crop.width * 4000, crop.height * 3000)).toBe(true)
        const free = moveCrop({ x: 0, y: 0, width: 1, height: 1 }, handle, delta, null, oriented)
        expect(free.width >= 0.05 - 1e-9 && free.height >= 0.05 - 1e-9).toBe(true)
      }
    }
  })

  it('makes an edited photo of 8192 px on its longest side, the crop in pixels of the turned original', () => {
    const turned = rotateEdit({ ...createPhotoEdit(), crop: { x: 0, y: 0, width: 0.5, height: 1 } }, 1)
    expect(planEditedSize({ width: 4096, height: 3072 }, createPhotoEdit(), 8192)).toEqual({ width: 8192, height: 6144 })
    expect(measureCropPixels({ width: 4096, height: 3072 }, turned)).toEqual({ left: 0, top: 0, width: 3072, height: 2048 })
    expect(isPristineEdit(createPhotoEdit())).toBe(true)
    expect(isPristineEdit(flipEdit(createPhotoEdit()))).toBe(false)
  })

  it('finds the corner, the side or the inside of the crop under the pointer', () => {
    const rect = placeCrop({ left: 10, top: 20, width: 400, height: 300 }, { x: 0.25, y: 0.25, width: 0.5, height: 0.5 })
    expect(rect).toEqual({ left: 110, top: 95, width: 200, height: 150 })
    expect(findCropHandle(rect, { x: 112, y: 97 })).toBe('nw')
    expect(findCropHandle(rect, { x: 310, y: 245 })).toBe('se')
    expect(findCropHandle(rect, { x: 210, y: 96 })).toBe('n')
    expect(findCropHandle(rect, { x: 210, y: 170 })).toBe('move')
    expect(findCropHandle(rect, { x: 5, y: 5 })).toBeNull()
  })
})

describe('16.13.0 photo editor state', () => {
  it('turns the shape with the photo, undoes every step and resets to the original', async () => {
    const globals = globalThis as Record<string, unknown>
    globals.ref = (value: unknown) => ({ value })
    globals.shallowRef = globals.ref
    globals.computed = (read: () => unknown) => ({
      get value() {
        return read()
      },
    })
    const { usePhotoEditor } = await import('../../app/composables/photo-editor')
    const editor = usePhotoEditor()
    editor.startWith({ width: 4000, height: 3000 })
    editor.chooseShape('4:3')
    editor.rotate(1)
    expect(editor.shapeKey.value).toBe('3:4')
    editor.tool.value = 'pen'
    editor.beginStroke({ x: 0.1, y: 0.1 })
    editor.extendStroke({ x: 0.2, y: 0.1 })
    editor.endStroke()
    expect(editor.edit.value.strokes[0]?.points).toHaveLength(2)
    editor.tool.value = 'eraser'
    editor.beginStroke({ x: 0.15, y: 0.1 })
    editor.cancelStroke()
    expect(editor.edit.value.strokes).toHaveLength(1)
    editor.reset()
    expect(editor.isPristine.value).toBe(true)
    editor.restorePrevious()
    expect(editor.edit.value.strokes).toHaveLength(1)
    editor.restorePrevious()
    editor.restorePrevious()
    editor.restorePrevious()
    expect(editor.isPristine.value).toBe(true)
    expect(editor.canUndo.value).toBe(false)
  })
})

describe('16.13.0 photo editor zoom', () => {
  it('fits the photo in the stage and keeps the point under the wheel still while zooming', async () => {
    const { fitImageRect, measureZoomShift } = await import('../../app/utils/image/photo-edit-overlay')
    const stage = { width: 500, height: 400 }
    expect(fitImageRect(stage, { width: 4000, height: 3000 }, { zoom: 1, panX: 0, panY: 0 }, 50)).toEqual({ left: 50, top: 50, width: 400, height: 300 })
    const focus = { x: 120, y: 90 }
    const before = fitImageRect(stage, { width: 4000, height: 3000 }, { zoom: 1, panX: 0, panY: 0 }, 50)
    const shift = measureZoomShift(stage, { panX: 0, panY: 0 }, focus, focus, 2)
    const after = fitImageRect(stage, { width: 4000, height: 3000 }, { zoom: 2, ...shift }, 50)
    const shareBefore = (focus.x - before.left) / before.width
    const shareAfter = (focus.x - after.left) / after.width
    expect(isNear(shareBefore, shareAfter)).toBe(true)
  })
})
