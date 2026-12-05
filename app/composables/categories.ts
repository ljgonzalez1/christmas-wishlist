import type { Category } from '#shared/contracts/gift'
import { useI18n } from './i18n'
import { useCategoryService } from './services'

/** Gift categories (names per language), loaded once and shared through the server payload. */
export function useCategories() {
  const categories = useState<Category[]>('ln-categories', () => [])
  const categoryService = useCategoryService()
  const { getCategoryName } = useI18n()
  const categoriesById = computed(() => new Map(categories.value.map(category => [category.id, category])))

  async function loadCategories(force = false): Promise<void> {
    if (categories.value.length && !force) return
    categories.value = (await categoryService.listCategories()).items
  }

  /** "🎮 Games", or '' for no category. */
  function describeCategory(categoryId: number | null | undefined): string {
    const category = categoryId ? categoriesById.value.get(categoryId) : undefined
    return category ? `${category.emoji} ${getCategoryName(category)}` : ''
  }

  return { categories, categoriesById, loadCategories, describeCategory }
}
