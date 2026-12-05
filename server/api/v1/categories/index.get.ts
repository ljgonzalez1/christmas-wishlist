import type { ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import { defineApiHandler } from '#server/core/http/api-handler'
import { requireAuthentication } from '#server/modules/auth/access-guards'
import { getCategories } from '#server/modules/categories/category-service'

export default defineApiHandler(async (event): Promise<ItemList<Category>> => {
  await requireAuthentication(event, { allowPendingPasswordChange: true })
  return { items: await getCategories() }
})
