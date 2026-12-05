import { uuidSchema, z } from './primitives'

export const notificationReadSchema = z.strictObject({ ids: z.array(uuidSchema).max(200).optional() })
