import { sanitizeText } from '../text/sanitize-text'
import { z } from './primitives'

const coordinateSchema = z.number().int().min(0).max(100_000)

/** Metadata the browser sends with every photo (how it was taken and cropped; never GPS). */
export const photoMetadataSchema = z.object({
  source: z.enum(['upload', 'camera', 'paste', 'drop']).nullish(),
  crop: z.object({
    x: coordinateSchema,
    y: coordinateSchema,
    width: z.number().int().min(1).max(100_000),
    height: z.number().int().min(1).max(100_000),
    aspect: z.string().max(12).regex(/^[a-z0-9:]*$/).nullish(),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
  }).nullish(),
  original: z.object({
    type: z.string().max(60).regex(/^[a-z0-9.+/-]*$/i).nullish(),
    bytes: z.number().int().min(0).max(200_000_000).nullish(),
    width: coordinateSchema.nullish(),
    height: coordinateSchema.nullish(),
    lastModified: z.number().int().min(0).max(8_640_000_000_000).nullish(),
    takenAt: z.string().max(40).regex(/^[0-9T:.+\- Z]*$/).nullish(),
    camera: z.string().max(80).transform(value => sanitizeText(value)).nullish(),
  }).nullish(),
})
export type PhotoMetadata = z.infer<typeof photoMetadataSchema>
