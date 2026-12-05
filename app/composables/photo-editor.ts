import { createPhotoEdit, moveCrop, fitCropToRatio, isPristineEdit, flipEdit, readOrientedSize, rotateEdit, type CropHandle, type CropRect, type EditStroke, type NormalizedPoint, type PhotoEdit, type PixelSize } from '~/utils/image/photo-edit-geometry'

/**
 * The photo editor's state (16.13.0): the edit (turns, mirror, crop, strokes; utils/image/photo-edit-geometry), the
 * tool (crop, pen, eraser), the pen's color and the stroke's width, the crop's shape, and the history behind
 * "undo". "Reset" goes back to the photo as it came (and can be undone too).
 * 16.13.1: each step of the history is a whole snapshot — the edit AND the crop's shape, which rules the next drags —
 * taken before anything changes; the tool, the color and the width are preferences outside the history.
 */
export type EditorTool = 'crop' | 'pen' | 'eraser'

/** Eight pen colors: dark, white, red, orange, yellow, green, blue, purple */
export const PEN_COLORS = [
  { key: 'black', value: '#1f2937' }, { key: 'white', value: '#ffffff' }, { key: 'red', value: '#e11d48' }, { key: 'orange', value: '#f97316' },
  { key: 'yellow', value: '#facc15' }, { key: 'green', value: '#16a34a' }, { key: 'blue', value: '#2563eb' }, { key: 'purple', value: '#9333ea' },
] as const

/** Widths of the pen and the eraser, as shares of the photo's longest side (thin … thick) */
export const STROKE_SIZES = [0.003, 0.006, 0.011, 0.018, 0.03] as const

export const EDIT_SHAPES = [
  { key: 'free', ratio: null }, { key: '1:1', ratio: 1 }, { key: '4:3', ratio: 4 / 3 }, { key: '3:4', ratio: 3 / 4 },
  { key: '16:9', ratio: 16 / 9 }, { key: '9:16', ratio: 9 / 16 },
] as const
export type EditShapeKey = typeof EDIT_SHAPES[number]['key']

/** A shape seen after a quarter turn */
const TURNED_SHAPES: Record<EditShapeKey, EditShapeKey> = { 'free': 'free', '1:1': '1:1', '4:3': '3:4', '3:4': '4:3', '16:9': '9:16', '9:16': '16:9' }
const MAX_HISTORY = 60
/** Points closer than this (a share of the photo) are not added to a stroke */
const MIN_POINT_GAP = 0.0015

interface EditorSnapshot {
  edit: PhotoEdit
  shapeKey: EditShapeKey
}

function isSameCrop(first: CropRect, second: CropRect): boolean {
  return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height
}

export function usePhotoEditor() {
  const edit = shallowRef<PhotoEdit>(createPhotoEdit())
  const tool = ref<EditorTool>('crop')
  const penColor = ref<string>(PEN_COLORS[2].value)
  const strokeSize = ref<number>(STROKE_SIZES[1])
  const shapeKey = ref<EditShapeKey>('free')
  const sourceSize = ref<PixelSize>({ width: 1, height: 1 })
  const history = shallowRef<EditorSnapshot[]>([])
  let drawing: EditStroke | null = null
  let cropStart: CropRect | null = null

  const oriented = computed(() => readOrientedSize(sourceSize.value, edit.value))
  const shapeRatio = computed(() => EDIT_SHAPES.find(shape => shape.key === shapeKey.value)?.ratio ?? null)
  const canUndo = computed(() => history.value.length > 0)
  /** The photo itself unchanged (what the export looks at) */
  const isPristine = computed(() => isPristineEdit(edit.value))
  /** Something to reset: the photo, or a fixed shape chosen for the crop */
  const canReset = computed(() => !isPristine.value || shapeKey.value !== 'free')

  function rememberCurrentSnapshot(): void {
    history.value = [...history.value.slice(-(MAX_HISTORY - 1)), { edit: edit.value, shapeKey: shapeKey.value }]
  }

  function applySnapshot(snapshot: EditorSnapshot): void {
    edit.value = snapshot.edit
    shapeKey.value = snapshot.shapeKey
  }

  /** One step of the history: the state before is kept, then the new one applied whole. */
  function commitSnapshot(next: EditorSnapshot): void {
    rememberCurrentSnapshot()
    applySnapshot(next)
  }

  function changeEdit(next: PhotoEdit): void {
    commitSnapshot({ edit: next, shapeKey: shapeKey.value })
  }

  /** A new photo: everything starts again. */
  function startWith(size: PixelSize): void {
    sourceSize.value = size
    edit.value = createPhotoEdit()
    history.value = []
    shapeKey.value = 'free'
    tool.value = 'crop'
  }

  function rotate(direction: 1 | -1): void {
    commitSnapshot({ edit: rotateEdit(edit.value, direction), shapeKey: TURNED_SHAPES[shapeKey.value] })
  }

  function flipPicture(): void {
    changeEdit(flipEdit(edit.value))
  }

  /** Back to the photo as it came and a free crop (one more step of the history: "undo" brings it all back). */
  function reset(): void {
    if (!canReset.value) return
    commitSnapshot({ edit: createPhotoEdit(), shapeKey: 'free' })
  }

  function restorePrevious(): void {
    const previous = history.value.at(-1)
    if (!previous) return
    history.value = history.value.slice(0, -1)
    applySnapshot(previous)
    drawing = null
    cropStart = null
  }

  function chooseShape(key: EditShapeKey): void {
    const ratio = EDIT_SHAPES.find(shape => shape.key === key)?.ratio ?? null
    const turned = readOrientedSize(sourceSize.value, edit.value)
    commitSnapshot({ edit: { ...edit.value, crop: fitCropToRatio(ratio, turned) }, shapeKey: key })
  }

  function beginCropDrag(): void {
    cropStart = edit.value.crop
    rememberCurrentSnapshot()
  }

  /** `delta`: how far the pointer went since the drag began, in shares of the turned picture */
  function moveCropDrag(handle: CropHandle, delta: NormalizedPoint): void {
    if (cropStart) edit.value = { ...edit.value, crop: moveCrop(cropStart, handle, delta, shapeRatio.value, oriented.value) }
  }

  function endCropDrag(): void {
    // A tap that changed nothing leaves no step in the history
    if (cropStart && isSameCrop(cropStart, edit.value.crop)) history.value = history.value.slice(0, -1)
    cropStart = null
  }

  /** `point`: a point of the ORIGINAL photo (shares of its width and height) */
  function beginStroke(point: NormalizedPoint): void {
    drawing = { kind: tool.value === 'eraser' ? 'eraser' : 'pen', color: penColor.value, width: strokeSize.value, points: [point] }
    changeEdit({ ...edit.value, strokes: [...edit.value.strokes, drawing] })
  }

  function extendStroke(point: NormalizedPoint): void {
    const last = drawing?.points.at(-1)
    if (!drawing || !last || Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_GAP) return
    drawing.points.push(point)
    edit.value = { ...edit.value }
  }

  function endStroke(): void {
    drawing = null
  }

  /** A second finger came down while drawing: it was a pinch, not a stroke. */
  function cancelStroke(): void {
    if (drawing) restorePrevious()
    drawing = null
  }

  return {
    edit, tool, penColor, strokeSize, shapeKey, oriented, canUndo, isPristine, canReset, sourceSize,
    startWith, rotate, flipPicture, reset, restorePrevious, chooseShape, beginCropDrag, moveCropDrag, endCropDrag, beginStroke, extendStroke, endStroke, cancelStroke,
  }
}

export type PhotoEditorState = ReturnType<typeof usePhotoEditor>
