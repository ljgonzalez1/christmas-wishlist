import type { MigrationFile } from './schema-compatibility'

/**
 * The complete schema of a new installation (server/assets/schema/current.sql): an empty database gets the current
 * release in one step, not the first release and every upgrade after it. Its "-- includes:" line names the migrations
 * it already contains; they are recorded as applied (same versions and checksums as an upgraded database, so every
 * later release upgrades both alike), and any newer migration still runs after it.
 */
export interface SchemaBaseline {
  sql: string
  includes: string[]
}

const INCLUDES_LINE = /^-- includes: ([a-z0-9_ ]+)$/m

export function readBaselineIncludes(sql: string): string[] {
  return INCLUDES_LINE.exec(sql)?.[1]?.trim().split(/\s+/) ?? []
}

/** Whether the baseline can replace the given migrations: every migration it names exists, in order, from the first. */
export function canUseBaseline(baseline: SchemaBaseline | null, files: readonly MigrationFile[]): baseline is SchemaBaseline {
  if (!baseline || !baseline.sql.trim() || baseline.includes.length === 0) return false
  const versions = files.map(file => file.version)
  return baseline.includes.every((version, index) => versions[index] === version)
}
