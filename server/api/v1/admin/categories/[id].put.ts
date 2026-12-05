import type { ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import { categorySchema } from '#shared/validation/admin-site'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteParameter, readValidatedJson } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { changeCategory, getCategories } from '#server/modules/categories/category-service'

export default defineApiHandler(async (event): Promise<ItemList<Category>> => {
  const auth = await requireAdmin(event)
  const categoryId = Number(readRouteParameter(event, 'id', /^\d{1,9}$/))
  await changeCategory(categoryId, await readValidatedJson(event, categorySchema))
  await recordAudit(buildRequestActor(event, auth), 'category_updated', { type: 'category', id: String(categoryId) })
  return { items: await getCategories() }
})
