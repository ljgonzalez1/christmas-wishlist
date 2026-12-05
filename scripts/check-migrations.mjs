#!/usr/bin/env node
// Guards the upgrade path (part of `yarn lint`): released migrations never change, new ones sort after them, names
// of other release lines are never reused, every table a new migration creates gets the text-cleaning trigger, and
// the complete schema of new installations (server/assets/schema/current.sql) contains every migration.
// Releasing a version = adding its new files and their SHA-256 to server/assets/migrations/released.json
// (`node scripts/check-migrations.mjs --print` shows the values) and folding them into current.sql
// (tests/db/upgrade.sh proves it is the same schema).
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MIGRATIONS_DIRECTORY = 'server/assets/migrations'
const BASELINE_FILE = 'server/assets/schema/current.sql'
const NAME_PATTERN = /^\d{3}(?:_\d{2})?_[a-z0-9_]+$/
// Names used by release lines that cannot be upgraded (5.x): reusing one would make the runner skip it
const RESERVED_NAMES = ['002_private_usernames']
const BASE_MIGRATION = '001_init'
const TABLES_WITHOUT_CLEANING = ['deployment', 'deployment_history', 'password_blocklists', 'cooldowns', 'alert_mails']

function readMigrations() {
  return readdirSync(MIGRATIONS_DIRECTORY).filter(file => file.endsWith('.sql')).sort().map((file) => {
    const sql = readFileSync(join(MIGRATIONS_DIRECTORY, file), 'utf8')
    return { name: file.replace(/\.sql$/, ''), sql, checksum: createHash('sha256').update(sql).digest('hex') }
  })
}

function findProblems(migrations, released) {
  const problems = []
  const names = migrations.map(migration => migration.name)
  for (const [name, checksum] of Object.entries(released)) {
    const migration = migrations.find(entry => entry.name === name)
    if (!migration) problems.push(`released migration ${name} is missing`)
    else if (migration.checksum !== checksum) problems.push(`released migration ${name} was edited (create a new migration instead)`)
  }
  const lastReleased = Object.keys(released).sort().at(-1) ?? ''
  for (const migration of migrations) {
    if (!NAME_PATTERN.test(migration.name)) problems.push(`${migration.name}: name must look like 013_01_short_description`)
    if (RESERVED_NAMES.includes(migration.name)) problems.push(`${migration.name}: name used by an older release line`)
    if (!(migration.name in released) && migration.name <= lastReleased) problems.push(`${migration.name}: new migrations must sort after ${lastReleased}`)
    if (migration.name === BASE_MIGRATION) continue
    const createdTables = [...migration.sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?([a-z_]+)/g)].map(match => match[1])
    const needsCleaning = createdTables.some(table => !TABLES_WITHOUT_CLEANING.includes(table))
    if (needsCleaning && !migration.sql.includes('SELECT attach_clean_text_triggers();')) {
      problems.push(`${migration.name}: new tables need "SELECT attach_clean_text_triggers();" at the end`)
    }
  }
  if (new Set(names).size !== names.length) problems.push('duplicate migration names')
  return problems
}

/** The new-installation schema names every migration, in order (it is "the latest version", not an old one). */
function findBaselineProblems(migrations) {
  const sql = readFileSync(BASELINE_FILE, 'utf8')
  const includes = /^-- includes: ([a-z0-9_ ]+)$/m.exec(sql)?.[1]?.trim().split(/\s+/) ?? []
  const names = migrations.map(migration => migration.name)
  if (includes.join(' ') === names.join(' ')) return []
  return [`${BASELINE_FILE} must include every migration in order ("-- includes: ${names.join(' ')}") and contain their changes`]
}

const migrations = readMigrations()
if (process.argv.includes('--print')) {
  console.log(JSON.stringify(Object.fromEntries(migrations.map(migration => [migration.name, migration.checksum])), null, 2))
  process.exit(0)
}
const released = JSON.parse(readFileSync(join(MIGRATIONS_DIRECTORY, 'released.json'), 'utf8'))
const problems = [...findProblems(migrations, released), ...findBaselineProblems(migrations)]
if (problems.length > 0) {
  console.error(`✖ migrations:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✔ migrations: ${migrations.length} files, ${Object.keys(released).length} released and unchanged; new installations get all of them at once`)
