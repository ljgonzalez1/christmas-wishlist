import type { QueryRunner } from '#server/core/database/connection'

/**
 * "Setup complete" = the first start-up that finished (database migrated, administrator created). Written once and
 * never changed; the sentinel starts mailing a while after it.
 */
const SETUP_COMPLETED_KEY = 'setup_completed_at'

export async function markSetupCompleted(runner: QueryRunner): Promise<void> {
  await runner`
    INSERT INTO settings (key, value) VALUES (${SETUP_COMPLETED_KEY}, ${runner.json(new Date().toISOString())})
    ON CONFLICT (key) DO NOTHING`
}

export async function readSetupCompletedAt(runner: QueryRunner): Promise<Date | null> {
  const [row] = await runner<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${SETUP_COMPLETED_KEY}`
  const instant = typeof row?.value === 'string' ? new Date(row.value) : null
  return instant && !Number.isNaN(instant.getTime()) ? instant : null
}
