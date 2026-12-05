import { describe, expect, it } from 'vitest'
import { judgeExistingSchema, type ExistingSchema, type MigrationFile } from '../../server/modules/bootstrap/schema-compatibility'

const FILES: MigrationFile[] = [
  { version: '001_init', sql: '-- base', checksum: 'base-sum' },
  { version: '002_01_future_change', sql: '-- later', checksum: 'later-sum' },
]

function describeSchema(overrides: Partial<ExistingSchema>): ExistingSchema {
  return { applied: [], hasMigrationTable: true, hasAccountsTable: true, ...overrides }
}

describe('schema compatibility before migrating', () => {
  it('installs on an empty database', () => {
    expect(judgeExistingSchema(describeSchema({ hasMigrationTable: false, hasAccountsTable: false }), FILES).kind).toBe('compatible')
  })

  it('applies newer migrations on a database of this release line', () => {
    expect(judgeExistingSchema(describeSchema({ applied: [{ version: '001_init', checksum: 'base-sum' }] }), FILES).kind).toBe('compatible')
  })

  it('refuses a database of releases 5–12 (no checksums)', () => {
    const verdict = judgeExistingSchema(describeSchema({ applied: [{ version: '001_init', checksum: null }] }), FILES)
    expect(verdict.kind === 'incompatible' && verdict.reason.includes('older than 13')).toBe(true)
  })

  it('refuses a database of release 13 (another line) and says so', () => {
    const applied = [{ version: '001_init', checksum: 'ad39206cd4307a833ade71993805910223cc68dccad86759bfb11c6891bbff5d' }]
    const verdict = judgeExistingSchema(describeSchema({ applied }), FILES)
    expect(verdict.kind === 'incompatible' && verdict.reason.includes('release 13')).toBe(true)
  })

  it('refuses a database of release 14 (another line) and says so', () => {
    const applied = [{ version: '001_init', checksum: '6a8cd491c7acbe03b11f0b5b66e8e946416d00cb509525482393741c9abe3a7f' }]
    const verdict = judgeExistingSchema(describeSchema({ applied }), FILES)
    expect(verdict.kind === 'incompatible' && verdict.reason.includes('release 14')).toBe(true)
  })

  it('refuses a database of release 15 (another line) and says so', () => {
    const applied = [{ version: '001_init', checksum: '98539c5f6c5f1750fb6d67ce48c02801a4847b9f540f8cf0efe769c0610a1583' }]
    const verdict = judgeExistingSchema(describeSchema({ applied }), FILES)
    expect(verdict.kind === 'incompatible' && verdict.reason.includes('release 15')).toBe(true)
  })

  it('refuses migrations this code does not know', () => {
    const applied = [{ version: '001_init', checksum: 'base-sum' }, { version: '003_01_unknown', checksum: 'x' }]
    const verdict = judgeExistingSchema(describeSchema({ applied }), FILES)
    expect(verdict.kind === 'incompatible' && verdict.reason.includes('003_01_unknown')).toBe(true)
  })

  it('refuses tables without a migration history', () => {
    expect(judgeExistingSchema(describeSchema({ hasMigrationTable: false }), FILES).kind).toBe('incompatible')
  })

  it('notices a released migration that was edited after it ran', () => {
    expect(judgeExistingSchema(describeSchema({ applied: [{ version: '001_init', checksum: 'other-sum' }] }), FILES).kind).toBe('incompatible')
  })
})
