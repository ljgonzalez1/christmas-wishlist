import type { ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import { categorySchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { createCategory, getCategories } from '#server/modules/categories/category-service'

export default defineApiHandler(async (event): Promise<ItemList<Category>> => {
  const auth = await requireAdmin(event)
  const body = await readValidatedJson(event, categorySchema)
  await createCategory(body)
  await recordAudit(buildRequestActor(event, auth), 'category_created', null, { name: body.names.es })
  return { items: await getCategories() }
}, { once: true })
