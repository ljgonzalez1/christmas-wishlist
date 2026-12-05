/** Minimal tar (ustar) writer: one file per archive (log rotation). */

function formatOctal(value: number, width: number): string {
  return `${value.toString(8).padStart(width - 1, '0')}\0`
}

function writeHeader(name: string, size: number, modifiedAt: Date): Buffer {
  const header = Buffer.alloc(512, 0)
  header.write(name.slice(0, 99), 0, 'utf8')
  header.write(formatOctal(0o644, 8), 100)
  header.write(formatOctal(0, 8), 108)
  header.write(formatOctal(0, 8), 116)
  header.write(formatOctal(size, 12), 124)
  header.write(formatOctal(Math.floor(modifiedAt.getTime() / 1000), 12), 136)
  header.write('        ', 148)
  header.write('0', 156)
  header.write('ustar\0', 257)
  header.write('00', 263)
  header.write('lista', 265)
  header.write('lista', 297)
  const checksum = header.reduce((sum, byte) => sum + byte, 0)
  header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148)
  return header
}

export function createSingleFileTar(name: string, data: Buffer, modifiedAt = new Date()): Buffer {
  const padding = (512 - (data.length % 512)) % 512
  return Buffer.concat([writeHeader(name, data.length, modifiedAt), data, Buffer.alloc(padding, 0), Buffer.alloc(1024, 0)])
}
