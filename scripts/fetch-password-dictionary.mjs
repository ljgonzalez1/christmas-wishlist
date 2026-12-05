#!/usr/bin/env node
/**
 * Downloads the 1 million most common passwords (SecLists) and writes, into the given folder:
 *   common-passwords-1m.txt     one password per line: lowercased, trimmed, de-duplicated and SORTED by UTF-16 code
 *                               units (JavaScript's default sort), so browser and server can binary-search it
 *   common-passwords-1m.txt.gz  the same, pre-compressed for the browser's worker
 * Used at Docker build time; never fails the build: without network the dictionary is simply missing and the panel
 * says so (the blocking dictionaries are off by default anyway).
 *   node scripts/fetch-password-dictionary.mjs data
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const SOURCES = [
  'https://raw.githubusercontent.com/danielmiessler/SecLists/master/Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt',
  'https://raw.githubusercontent.com/danielmiessler/SecLists/master/Passwords/Common-Credentials/10-million-password-list-top-1000000.txt',
  'https://cdn.jsdelivr.net/gh/danielmiessler/SecLists@master/Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt',
]
const MIN_WORDS = 500_000

const outDir = process.argv[2] || 'data'
mkdirSync(outDir, { recursive: true })

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000), headers: { 'user-agent': 'lista-navidena-build' } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.text()
}

for (const url of SOURCES) {
  try {
    const text = await download(url)
    // eslint-disable-next-line no-control-regex -- drop lines with control characters
    const words = [...new Set(text.split(/\r?\n/).map(line => line.trim().toLowerCase()).filter(line => line.length > 0 && line.length <= 255 && !/[\u0000-\u001F]/.test(line)))].sort()
    if (words.length < MIN_WORDS) throw new Error(`only ${words.length} words`)
    const body = `${words.join('\n')}\n`
    const file = join(outDir, 'common-passwords-1m.txt')
    writeFileSync(file, body)
    writeFileSync(`${file}.gz`, gzipSync(body, { level: 9 }))
    console.log(`password dictionary: ${words.length} words from ${url}`)
    process.exit(0)
  }
  catch (error) {
    console.warn(`password dictionary: ${url} failed (${error instanceof Error ? error.message : error})`)
  }
}
console.warn('password dictionary: NOT available (no source answered). Blocking dictionaries will report it as missing.')
process.exit(0)
