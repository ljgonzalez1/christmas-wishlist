import { z } from './primitives'

/** How the admin previews a member's gift (16.6): as its owner or as anybody who could give it. */
export const adminGiftViewQuerySchema = z.object({
  as: z.enum(['giver', 'owner']).default('giver'),
})
