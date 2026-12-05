import type { QueryRunner } from '#server/core/database/connection'

/** Stored settings by key (JSON values, validated by whoever reads them). */
export type StoredSettings = ReadonlyMap<string, unknown>

export async function readStoredSettings(runner: QueryRunner): Promise<StoredSettings> {
  const rows = await runner<{ key: string, value: unknown }[]>`SELECT key, value FROM settings WHERE value IS NOT NULL`
  return new Map(rows.map(row => [row.key, row.value]))
}

/** One setting's stored value (undefined when it was never saved). */
export async function readSetting(runner: QueryRunner, key: string): Promise<unknown> {
  const [row] = await runner<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${key}`
  return row?.value
}

/** The same, locked until the transaction ends (a concurrent change waits for it). */
export async function readSettingForUpdate(runner: QueryRunner, key: string): Promise<unknown> {
  const [row] = await runner<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${key} FOR UPDATE`
  return row?.value
}

export async function saveSetting(runner: QueryRunner, key: string, value: NonNullable<unknown>): Promise<void> {
  await runner`
    INSERT INTO settings (key, value) VALUES (${key}, ${runner.json(value)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`
}

/** Removing a setting means "use the built-in default" again. */
export async function removeSetting(runner: QueryRunner, key: string): Promise<void> {
  await runner`DELETE FROM settings WHERE key = ${key}`
}
