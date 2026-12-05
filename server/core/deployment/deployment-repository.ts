import { computeSha256 } from '../security/tokens'
import type { QueryRunner } from '../database/connection'

const SCHEMA_DESCRIPTION_KEY = 'sql:schema-description.sql'

export interface DeploymentRecord {
  deploymentId: string
  codeHash: string
  schemaHash: string
  appVersion: string
}

/** SHA-256 of a deterministic description of the "public" schema (same schema → same hash). */
export async function readSchemaHash(runner: QueryRunner): Promise<string> {
  const query = await useStorage('assets:server').getItem<string>(SCHEMA_DESCRIPTION_KEY)
  if (!query) throw new Error(`Missing server asset ${SCHEMA_DESCRIPTION_KEY}`)
  const [row] = await runner.unsafe<{ description: string | null }[]>(String(query))
  return computeSha256(row?.description ?? '')
}

export async function readDeploymentSeed(runner: QueryRunner): Promise<string | null> {
  const [row] = await runner<{ seed: string }[]>`SELECT seed::text AS seed FROM deployment WHERE id = 1`
  return row?.seed ?? null
}

export async function findLatestDeploymentId(runner: QueryRunner): Promise<string | null> {
  const [row] = await runner<{ deploymentId: string }[]>`SELECT deployment_id FROM deployment_history ORDER BY last_seen_at DESC LIMIT 1`
  return row?.deploymentId ?? null
}

export async function findDeploymentStart(runner: QueryRunner, deploymentId: string): Promise<Date | null> {
  const [row] = await runner<{ firstSeenAt: Date }[]>`SELECT first_seen_at FROM deployment_history WHERE deployment_id = ${deploymentId}`
  return row?.firstSeenAt ?? null
}

export async function lockDeploymentHistory(runner: QueryRunner): Promise<void> {
  await runner`SELECT pg_advisory_xact_lock(hashtext('lista-navidena-deployment'))`
}

export async function saveDeploymentRecord(runner: QueryRunner, record: DeploymentRecord): Promise<void> {
  await runner`
    INSERT INTO deployment_history (deployment_id, code_hash, schema_hash, app_version)
    VALUES (${record.deploymentId}, ${record.codeHash}, ${record.schemaHash}, ${record.appVersion})
    ON CONFLICT (deployment_id) DO UPDATE SET last_seen_at = now(), app_version = EXCLUDED.app_version`
}

/** 16.11.1: every deployment this database has seen (their sessions stay valid) */
export async function listDeploymentIds(runner: QueryRunner): Promise<string[]> {
  const rows = await runner<{ deploymentId: string }[]>`SELECT deployment_id FROM deployment_history`
  return rows.map(row => row.deploymentId)
}
