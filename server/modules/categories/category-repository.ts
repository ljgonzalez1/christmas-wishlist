import type { Category, CategoryNames } from '#shared/contracts/gift'
import { LANGUAGES } from '#shared/i18n/locale-codes'
import type { QueryRunner } from '#server/core/database/connection'

/** A category with its name in every language. */
export interface CategoryDraft {
  names: CategoryNames
  emoji: string
  sortOrder: number
}

interface CategoryRow {
  id: number
  emoji: string
  sortOrder: number
  names: Partial<CategoryNames> | null
}

/** Every language present: a missing translation borrows the first one available. */
function completeNames(names: Partial<CategoryNames> | null): CategoryNames {
  const fallback = LANGUAGES.map(language => names?.[language]).find(Boolean) ?? ''
  return Object.fromEntries(LANGUAGES.map(language => [language, names?.[language] ?? fallback])) as CategoryNames
}

export async function listCategories(runner: QueryRunner): Promise<Category[]> {
  const rows = await runner<CategoryRow[]>`
    SELECT category.id, category.emoji, category.sort_order,
           (SELECT jsonb_object_agg(name_entry.language, name_entry.name) FROM category_names name_entry
             WHERE name_entry.category_id = category.id) AS names
      FROM categories category ORDER BY category.sort_order, category.id`
  return rows.map(row => ({ id: row.id, emoji: row.emoji, sortOrder: row.sortOrder, names: completeNames(row.names) }))
}

export async function isCategoryPresent(runner: QueryRunner, categoryId: number): Promise<boolean> {
  const [row] = await runner<{ present: boolean }[]>`SELECT EXISTS (SELECT 1 FROM categories WHERE id = ${categoryId}) AS present`
  return row?.present ?? false
}

async function saveNames(runner: QueryRunner, categoryId: number, names: CategoryNames): Promise<void> {
  for (const language of LANGUAGES) {
    await runner`
      INSERT INTO category_names (category_id, language, name) VALUES (${categoryId}, ${language}, ${names[language]})
      ON CONFLICT (category_id, language) DO UPDATE SET name = EXCLUDED.name`
  }
}

/** Categories keep a database-generated number: it is what gifts store. */
export async function insertCategory(runner: QueryRunner, draft: CategoryDraft): Promise<number> {
  const [row] = await runner<{ id: number }[]>`INSERT INTO categories (emoji, sort_order) VALUES (${draft.emoji}, ${draft.sortOrder}) RETURNING id`
  await saveNames(runner, row!.id, draft.names)
  return row!.id
}

export async function updateCategory(runner: QueryRunner, categoryId: number, draft: CategoryDraft): Promise<void> {
  await runner`UPDATE categories SET emoji = ${draft.emoji}, sort_order = ${draft.sortOrder} WHERE id = ${categoryId}`
  await saveNames(runner, categoryId, draft.names)
}

export async function deleteCategory(runner: QueryRunner, categoryId: number): Promise<void> {
  await runner`DELETE FROM categories WHERE id = ${categoryId}`
}
