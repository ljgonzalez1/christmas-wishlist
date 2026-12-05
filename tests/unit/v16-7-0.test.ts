import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { buildBackupName, formatBackupStamp, judgeBackupCompatibility, parseBackupName, parseStorageEntry } from '../../shared/domain/backup-archive'
import { DEFAULT_BACKUP_SCHEDULE, findCurrentSlot, findDueSlot, findNextSlot, readBackupSchedule } from '../../shared/domain/backup-schedule'
import { formatCountdown, isPlausibleMaintenanceEnd, isValidMaintenanceEnd, MAINTENANCE_MAX_MINUTES } from '../../shared/domain/maintenance-timer'
import { isReservedName } from '../../shared/text/reserved-names'
import { backupScheduleSchema } from '../../shared/validation/backups'
import { createDumpGuard, DumpRejectedError } from '../../server/modules/backups/dump-guard'
import { planStorageChanges } from '../../server/modules/backups/restore-storage'
import { readJobView, startJob } from '../../server/modules/backups/backup-job'

/** 16.7.0: backups and restores (names, compatibility, schedule, guard, plan, progress), maintenance and names. */
const HOUR_MS = 3_600_000
const migrations = [{ version: '001_init', checksum: 'a'.repeat(64) }, { version: '016_08_backups', checksum: 'b'.repeat(64) }]

async function readAll(stream: NodeJS.ReadableStream): Promise<string> {
  let text = ''
  for await (const chunk of stream) text += chunk.toString()
  return text
}

describe('16.7.0 backup names and compatibility', () => {
  it('names a backup after its database, version and UTC second, URL-safe, and reads it back', () => {
    const date = new Date('2026-11-30T04:20:05.789Z')
    expect(formatBackupStamp(date)).toBe('2026-11-30T04-20-05Z')
    const name = buildBackupName('Lista Navideña', '16.7.0', date)
    expect(name).toBe('lista-navide-a_v16.7.0_2026-11-30T04-20-05Z.zip')
    expect(encodeURIComponent(name)).toBe(name)
    expect(parseBackupName(name)).toEqual({ database: 'lista-navide-a', appVersion: '16.7.0', createdAt: new Date('2026-11-30T04:20:05Z') })
    expect(parseBackupName('lista_v16.7.0_2026-11-30T04-20-05Z-2.zip')?.appVersion).toBe('16.7.0')
    expect(parseBackupName('lista_v16.7.0_2026-11-30T04-20-05Z.zip.json')).toBeNull()
    expect(parseBackupName('../x_v1.0.0_2026-11-30T04-20-05Z.zip')).toBeNull()
  })

  it('restores only the same version with the same migrations (not by the name alone)', () => {
    const current = { appVersion: '16.7.0', migrations }
    expect(judgeBackupCompatibility({ appVersion: '16.7.0', migrations: [...migrations].reverse() }, current)).toBe('compatible')
    expect(judgeBackupCompatibility({ appVersion: '16.7.1', migrations }, current)).toBe('newerVersion')
    expect(judgeBackupCompatibility({ appVersion: '16.6.1', migrations }, current)).toBe('olderVersion')
    expect(judgeBackupCompatibility({ appVersion: '16.7.0', migrations: migrations.slice(0, 1) }, current)).toBe('otherMigrations')
    expect(judgeBackupCompatibility({ appVersion: '16.7.0', migrations: [{ version: '001_init', checksum: 'c'.repeat(64) }, migrations[1]!] }, current)).toBe('otherMigrations')
    expect(judgeBackupCompatibility(null, current)).toBe('unreadable')
  })

  it('accepts only storage entries of the four buckets', () => {
    expect(parseStorageEntry('storage/gifts/u1/x.webp')).toEqual({ role: 'gifts', key: 'u1/x.webp' })
    expect(parseStorageEntry('storage/bak/x.zip')).toBeNull()
    expect(parseStorageEntry('database/backup_completo_x.sql')).toBeNull()
  })
})

describe('16.7.0 backup schedule', () => {
  const zone = 'America/Santiago'
  it('defaults to off, daily, 04:20 and repairs anything stored wrong', () => {
    expect(DEFAULT_BACKUP_SCHEDULE).toEqual({ enabled: false, frequency: 'daily', time: '04:20', weekday: 0, monthDay: 1 })
    expect(readBackupSchedule({ enabled: true, frequency: 'hourly', time: '25:00', weekday: 9 })).toEqual({ ...DEFAULT_BACKUP_SCHEDULE, enabled: true })
    expect(backupScheduleSchema.safeParse({ ...DEFAULT_BACKUP_SCHEDULE, time: '4:20' }).success).toBe(false)
  })

  it('takes each slot once, at or after its time, in the site time zone', () => {
    const schedule = { ...DEFAULT_BACKUP_SCHEDULE, enabled: true }
    // 2026-11-30 07:19 UTC = 04:19 in Santiago (UTC-3 in summer)
    const before = Date.parse('2026-11-30T07:19:00Z')
    const after = Date.parse('2026-11-30T07:21:00Z')
    expect(findDueSlot(schedule, zone, before, null)).toBeNull()
    expect(findDueSlot(schedule, zone, after, null)).toBe('2026-11-30T04:20')
    expect(findDueSlot(schedule, zone, after, '2026-11-30T04:20')).toBeNull()
    expect(findDueSlot({ ...schedule, enabled: false }, zone, after, null)).toBeNull()
    expect(findNextSlot(schedule, zone, after, '2026-11-30T04:20')).toBe('2026-12-01 04:20')
  })

  it('weekly and monthly slots fall on their day (a short month uses its last day)', () => {
    const weekly = { ...DEFAULT_BACKUP_SCHEDULE, enabled: true, frequency: 'weekly' as const, weekday: 1 }
    expect(findCurrentSlot(weekly, 'UTC', Date.parse('2026-11-30T05:00:00Z'))).toBe('2026-11-30T04:20') // a Monday
    expect(findCurrentSlot(weekly, 'UTC', Date.parse('2026-12-01T05:00:00Z'))).toBeNull()
    const monthly = { ...DEFAULT_BACKUP_SCHEDULE, enabled: true, frequency: 'monthly' as const, monthDay: 31 }
    expect(findCurrentSlot(monthly, 'UTC', Date.parse('2026-11-30T05:00:00Z'))).toBe('2026-11-30T04:20')
    expect(findNextSlot(monthly, 'UTC', Date.parse('2026-12-01T05:00:00Z'), null)).toBe('2026-12-31 04:20')
  })
})

describe('16.7.0 maintenance: 2 days at most, countdown', () => {
  const now = Date.parse('2026-11-30T12:00:00Z')
  it('limits a new end to 2 days, keeps an end saved before', () => {
    expect(MAINTENANCE_MAX_MINUTES).toBe(2880)
    expect(isValidMaintenanceEnd(new Date(now + 47 * HOUR_MS).toISOString(), now)).toBe(true)
    expect(isValidMaintenanceEnd(new Date(now + 49 * HOUR_MS).toISOString(), now)).toBe(false)
    const saved = new Date(now + 10 * 24 * HOUR_MS).toISOString()
    expect(isValidMaintenanceEnd(saved, now, saved)).toBe(true)
    expect(isPlausibleMaintenanceEnd(saved, now)).toBe(true)
  })

  it('counts down in a language-neutral way', () => {
    expect(formatCountdown(65_000)).toBe('1:05')
    expect(formatCountdown(3 * HOUR_MS + 4 * 60_000 + 5_000)).toBe('3:04:05')
    expect(formatCountdown(27 * HOUR_MS)).toBe('1 d 03:00:00')
    expect(formatCountdown(-5)).toBe('0:00')
  })
})

describe('16.7.0 reserved names', () => {
  it('refuses the bucket names and the backup words for new names', () => {
    expect(isReservedName('bak', null)).toBe(true)
    expect(isReservedName('  B.A.K ', null)).toBe(true)
    expect(isReservedName('Respaldo', null)).toBe(true)
    expect(isReservedName('fotos-familia', null, ['fotos-familia'])).toBe(true)
    expect(isReservedName('Bicicleta', null, ['fotos-familia'])).toBe(false)
  })
})

describe('16.7.0 dump guard', () => {
  const dump = [
    '\\restrict abc123', 'SET statement_timeout = 0;', 'COPY public.schema_migrations (version, applied_at, checksum) FROM stdin;',
    `001_init\t2026-01-01\t${'a'.repeat(64)}`, '\\.', 'COPY public.notes (id, body) FROM stdin;', '1\t\\\\! not a command, data', '\\.', '\\unrestrict abc123', '',
  ].join('\n')

  it('wraps the script in its own restriction and reads the migrations the dump really holds', async () => {
    const guard = createDumpGuard('mine')
    const text = await readAll(Readable.from([Buffer.from(dump.slice(0, 50)), Buffer.from(dump.slice(50))]).pipe(guard.stream))
    expect(text.startsWith('\\restrict mine\n')).toBe(true)
    expect(text.trimEnd().endsWith('\\unrestrict mine')).toBe(true)
    expect(text).not.toContain('abc123')
    expect(text).toContain('\\\\! not a command')
    expect(guard.readMigrations()).toEqual([{ version: '001_init', checksum: 'a'.repeat(64) }])
  })

  it('refuses a psql command outside the data', async () => {
    const guard = createDumpGuard('mine')
    const failure = await readAll(Readable.from([Buffer.from(`SET x = 1;\n\\! rm -rf /\n`)]).pipe(guard.stream)).then(() => null, (error: unknown) => error)
    expect(failure instanceof DumpRejectedError).toBe(true)
  })
})

describe('16.7.0 restore plan and progress', () => {
  it('writes only what differs and removes what the backup does not have', () => {
    const current = [
      { role: 'gifts' as const, key: 'u/a.webp', bytes: 10, crc: 1 },
      { role: 'gifts' as const, key: 'u/b.webp', bytes: 10, crc: 2 },
      { role: 'profiles' as const, key: 'u/c.webp', bytes: 5, crc: 3 },
    ]
    const buildEntry = (crc: number, size: number) => ({ name: '', method: 8, crc, compressedSize: size, size, localOffset: 0, modifiedAt: new Date() })
    const plan = planStorageChanges(current, [
      { role: 'gifts', key: 'u/a.webp', entry: buildEntry(1, 10) },
      { role: 'gifts', key: 'u/b.webp', entry: buildEntry(9, 10) },
      { role: 'gifts', key: 'u/new.webp', entry: buildEntry(4, 7) },
    ])
    expect(plan.unchanged).toBe(1)
    expect(plan.writes.map(write => [write.key, write.existed])).toEqual([['u/b.webp', true], ['u/new.webp', false]])
    expect(plan.extras.map(item => item.key)).toEqual(['u/c.webp'])
  })

  it('moves one bar forward only, weighed by each step, and allows one job at a time', () => {
    const job = startJob('backup', 'admin', [{ id: 'a', weight: 1 }, { id: 'b', weight: 3 }])!
    expect(startJob('backup', 'admin', [])).toBeNull()
    job.enterStep('b')
    job.reportFraction(0.5)
    expect(readJobView()!.percent).toBe(62.5)
    job.reweighStep('a', 0)
    expect(readJobView()!.percent).toBe(62.5)
    job.reportFraction(0.9)
    expect(readJobView()!.percent).toBe(90)
    job.finish('succeeded')
    expect(readJobView()!.percent).toBe(100)
    expect(startJob('backup', 'admin', [{ id: 'a', weight: 1 }])).not.toBeNull()
  })
})
