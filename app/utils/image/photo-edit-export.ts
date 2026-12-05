import { TUNING } from '#shared/config/tuning'
import { UPLOAD_MAX_BYTES } from '#shared/constants/limits'
import { encodeCanvas } from './image-encoding'
import { assertGiftPhotoSize, prepareGiftPhoto, type PreparedImage, type SourceArea } from './image-preparation'
import { isPristineEdit, measureCropPixels, type PhotoEdit } from './photo-edit-geometry'
import { renderEditedPhoto, type EditSource } from './photo-edit-render'

/**
 * The photo editor's result (16.13.0). An edited photo (turned, mirrored, cropped or drawn on) is made at 8192 px on
 * its longest side — the original enlarged, so the pen's lines stay sharp — or as large as the device can draw
 * (phones: 4096; devices that report 4 GB of memory or less: 4096), then encoded under the upload limit (smaller if
 * needed); the server keeps it at 4096 and makes its copies. A photo left as it came goes as before (never enlarged).
 */
export const EDITED_PHOTO_SIDE = 8192
const LOW_MEMORY_GB = 4
const LOW_MEMORY_SIDE = 4096
const MULTIPART_OVERHEAD_BYTES = TUNING.appUtilsImageImagePreparation.MULTIPART_OVERHEAD_BYTES

export interface EditedPhoto {
  prepared: PreparedImage
  /** The framed part, in pixels of the turned original (sent along as the photo's crop) */
  area: SourceArea
}

/** The side an edit is made at on this device. */
export function chooseEditedSide(): number {
  const memory = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return memory && memory <= LOW_MEMORY_GB ? LOW_MEMORY_SIDE : EDITED_PHOTO_SIDE
}

export async function prepareEditedPhoto(source: EditSource, edit: PhotoEdit, minSide: number): Promise<EditedPhoto> {
  const area = measureCropPixels(source, edit)
  if (isPristineEdit(edit)) return { prepared: await prepareGiftPhoto(source, area, minSide), area }
  assertGiftPhotoSize({ width: area.width, height: area.height }, minSide)
  const canvas = renderEditedPhoto(source, edit, chooseEditedSide())
  try {
    const file = await encodeCanvas(canvas, UPLOAD_MAX_BYTES - MULTIPART_OVERHEAD_BYTES, minSide)
    return { prepared: { file, width: canvas.width, height: canvas.height, previewUrl: URL.createObjectURL(file) }, area }
  }
  finally {
    canvas.width = 0
    canvas.height = 0
  }
}
