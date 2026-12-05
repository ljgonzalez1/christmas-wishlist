import { TUNING } from '#shared/config/tuning'
import type { Category } from '#shared/contracts/gift'
import { createLocalizedText, LANGUAGES, type LocalizedText } from '#shared/i18n/locale-codes'
import { categorySchema } from '#shared/validation/admin-site'
import { readFailureMessage } from '~/utils/failure-message'
import { useCategories } from './categories'
import { useConfirmDialog } from './confirm-dialog'
import { useFormErrors } from './form-errors'
import { useI18n } from './i18n'
import { useAdminSiteService } from './services'
import { useToast } from './toast'

export interface CategoryValues {
  /** null = a new category */
  id: number | null
  names: LocalizedText
  emoji: string
  sortOrder: number
}

const DEFAULT_EMOJI = '🎁'
const DEFAULT_SORT_ORDER = TUNING.appComposablesCategoryEditor.DEFAULT_SORT_ORDER

function createEmptyCategory(): CategoryValues {
  return { id: null, names: createLocalizedText(''), emoji: DEFAULT_EMOJI, sortOrder: DEFAULT_SORT_ORDER }
}

/** Gift categories: a name per language, an emoji and an order. Saving answers with the whole new list. */
export async function useCategoryEditor() {
  const siteService = useAdminSiteService()
  const toast = useToast()
  const { translate, getCategoryName } = useI18n()
  const { requestConfirmation } = useConfirmDialog()
  const { categories, loadCategories } = useCategories()
  const errors = useFormErrors()
  const values = reactive<CategoryValues>(createEmptyCategory())
  await loadCategories(true)

  function startEditingCategory(category: Category): void {
    errors.clearErrors()
    Object.assign(values, { id: category.id, names: { ...category.names }, emoji: category.emoji, sortOrder: category.sortOrder })
  }

  function resetCategoryForm(): void {
    errors.clearErrors()
    Object.assign(values, createEmptyCategory())
  }

  async function saveCategory(): Promise<void> {
    errors.clearErrors()
    const parsed = categorySchema.safeParse({ names: { ...values.names }, emoji: values.emoji, sortOrder: values.sortOrder })
    if (!parsed.success) return errors.showValidationErrors(parsed.error)
    try {
      const saved = values.id ? await siteService.updateCategory(values.id, parsed.data) : await siteService.createCategory(parsed.data)
      categories.value = saved.items
      toast.showSuccess(translate('admin.categories.saved'))
      resetCategoryForm()
    }
    catch (error) {
      errors.showFailure(error)
    }
  }

  async function deleteCategory(category: Category): Promise<void> {
    const isConfirmed = await requestConfirmation({
      title: translate('admin.categories.deleteTitle', { name: getCategoryName(category) }), message: translate('admin.categories.deleteMsg'),
      confirmLabel: translate('common.delete'), isDanger: true,
    })
    if (!isConfirmed) return
    try {
      categories.value = (await siteService.deleteCategory(category.id)).items
    }
    catch (error) {
      toast.showError(readFailureMessage(error, translate('common.unknownError')))
    }
  }

  return { categories, values, errors, languages: LANGUAGES, startEditingCategory, resetCategoryForm, saveCategory, deleteCategory }
}
