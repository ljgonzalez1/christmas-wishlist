import type { ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { readRouteParameter } from '#server/core/http/input'
import { requireAdmin } from '#server/modules/auth/access-guards'
import { buildRequestActor } from '#server/modules/auth/request-actor'
import { recordAudit } from '#server/modules/audit/audit-service'
import { getCategories, removeCategory } from '#server/modules/categories/category-service'

/** Gifts of a deleted category simply lose it. */
export default defineApiHandler(async (event): Promise<ItemList<Category>> => {
  const auth = await requireAdmin(event)
  const categoryId = Number(readRouteParameter(event, 'id', /^\d{1,9}$/))
  await removeCategory(categoryId)
  await recordAudit(buildRequestActor(event, auth), 'category_deleted', { type: 'category', id: String(categoryId) })
  return { items: await getCategories() }
})
