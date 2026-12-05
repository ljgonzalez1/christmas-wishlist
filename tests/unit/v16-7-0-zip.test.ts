import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createZipWriter } from '../../server/core/archive/zip-writer'
import { openZipArchive, ZipFormatError } from '../../server/core/archive/zip-reader'

/** 16.7.0: the backups' ZIP container written and read back, byte for byte, and a damaged archive refused. */
async function runInTemporaryDirectory(run: (directory: string) => Promise<void>): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), 'ln-zip-'))
  try {
    await run(directory)
  }
  finally {
    await rm(directory, { recursive: true, force: true })
  }
}

describe('16.7.0 ZIP writer and reader', () => {
  it('round-trips files and buffers (deflate 9, UTF-8 names, empty entries)', async () => {
    await runInTemporaryDirectory(async (directory) => {
      const text = Buffer.from('INSERT INTO gifts VALUES (1, \'Regalo navideño ñandú\');\n'.repeat(5000))
      const noise = randomBytes(300_000)
      await writeFile(join(directory, 'dump.sql'), text)
      await writeFile(join(directory, 'photo.webp'), noise)
      const writer = await createZipWriter(join(directory, 'backup.zip'))
      let progressed = 0
      await writer.addBuffer('manifest.json', Buffer.from('{"format":1}'))
      await writer.addFile('database/backup_completo_2026-11-30T04-20-00Z.sql', join(directory, 'dump.sql'), (bytes) => {
        progressed += bytes
      })
      await writer.addFile('storage/gifts/fotos/ñ.webp', join(directory, 'photo.webp'))
      await writer.addBuffer('storage/app/empty.txt', Buffer.alloc(0))
      const written = await writer.finish()
      expect(written.entries).toBe(4)
      expect(progressed).toBe(text.length)

      const archive = await openZipArchive(join(directory, 'backup.zip'))
      expect(archive.entries.map(entry => entry.name)).toEqual(['manifest.json', 'database/backup_completo_2026-11-30T04-20-00Z.sql', 'storage/gifts/fotos/ñ.webp', 'storage/app/empty.txt'])
      const [manifest, dump, photo, empty] = archive.entries
      expect((await archive.readEntry(manifest!, 1000)).toString()).toBe('{"format":1}')
      expect(dump!.compressedSize).toBeLessThan(dump!.size / 10)
      await archive.extractEntry(dump!, join(directory, 'out.sql'))
      expect((await readFile(join(directory, 'out.sql'))).equals(text)).toBe(true)
      expect((await archive.readEntry(photo!, 1_000_000)).equals(noise)).toBe(true)
      expect((await archive.readEntry(empty!, 10)).length).toBe(0)
      await archive.close()
    })
  })

  it('refuses a damaged entry (CRC) and a file that is not a ZIP', async () => {
    await runInTemporaryDirectory(async (directory) => {
      const path = join(directory, 'backup.zip')
      const writer = await createZipWriter(path)
      await writer.addBuffer('database/dump.sql', Buffer.from('SELECT 1;\n'.repeat(2000)))
      await writer.finish()
      const bytes = await readFile(path)
      // Flip a byte inside the compressed data (after the 30-byte header and the 17-byte name)
      bytes[60] = bytes[60]! ^ 0xFF
      await writeFile(path, bytes)
      const archive = await openZipArchive(path)
      await expect(archive.readEntry(archive.entries[0]!, 1_000_000)).rejects.toThrow()
      await archive.close()

      await writeFile(join(directory, 'not.zip'), Buffer.from('hello'))
      const failure = await openZipArchive(join(directory, 'not.zip')).then(() => null, (error: unknown) => error)
      expect(failure instanceof ZipFormatError).toBe(true)
    })
  })
})
