import type { ItemList } from '#shared/contracts/common'
import type { Category } from '#shared/contracts/gift'
import type { ApiClient } from '../api/api-client'

export interface CategoryService {
  listCategories(): Promise<ItemList<Category>>
}

export function createCategoryService(api: ApiClient): CategoryService {
  return {
    listCategories: () => api.get<ItemList<Category>>('/categories'),
  }
}
