import { buildPhotoTierUrl } from '#shared/media/photo-tiers'
import { ImageError } from './image-error'

/**
 * A saved photo downloaded whole (16.13.0: the largest size the site keeps, 4096 px) to be edited on this device:
 * public files, asked without credentials (the installed app answers from its saved copy when it has one).
 */
export async function downloadPhotoForEditing(url: string): Promise<File> {
  const response = await fetch(buildPhotoTierUrl(url, 'full'), { mode: 'cors', credentials: 'omit' })
  if (!response.ok) throw new ImageError('image.unreadable')
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) throw new ImageError('image.notImage')
  return new File([blob], blob.type === 'image/webp' ? 'photo.webp' : 'photo', { type: blob.type, lastModified: Date.now() })
}
