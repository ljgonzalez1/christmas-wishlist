import type { Category } from '#shared/contracts/gift'
import { getDatabase, type Transaction } from '#server/core/database/connection'
import { ConflictError, NotFoundError, ValidationError } from '#server/core/errors/app-errors'
import { isUniqueViolation } from '#server/core/errors/database-errors'
import { createDeferredMessage } from '#shared/i18n/deferred-messages'
import {
  deleteCategory, insertCategory, isCategoryPresent, listCategories, updateCategory, type CategoryDraft,
} from './category-repository'

export async function getCategories(): Promise<Category[]> {
  return await listCategories(getDatabase())
}

/** @throws ValidationError when a gift points at a category that does not exist. */
export async function assertCategoryExists(categoryId: number | null | undefined): Promise<void> {
  if (!categoryId || await isCategoryPresent(getDatabase(), categoryId)) return
  throw new ValidationError({ categoryId: createDeferredMessage('errors.categoryMissing') })
}

async function runCategoryWrite(write: (transaction: Transaction) => Promise<unknown>): Promise<void> {
  try {
    await getDatabase().begin(write)
  }
  catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError('errors.categoryExists')
    throw error
  }
}

export async function createCategory(draft: CategoryDraft): Promise<void> {
  await runCategoryWrite(transaction => insertCategory(transaction, draft))
}

export async function changeCategory(categoryId: number, draft: CategoryDraft): Promise<void> {
  if (!(await isCategoryPresent(getDatabase(), categoryId))) throw new NotFoundError('errors.categoryNotFound')
  await runCategoryWrite(transaction => updateCategory(transaction, categoryId, draft))
}

/** Gifts of a deleted category simply lose it (the database sets it to null). */
export async function removeCategory(categoryId: number): Promise<void> {
  if (!(await isCategoryPresent(getDatabase(), categoryId))) throw new NotFoundError('errors.categoryNotFound')
  await deleteCategory(getDatabase(), categoryId)
}
