#!/usr/bin/env node
// Trojan Source guard: fails when a source file contains control or invisible characters (bidirectional overrides,
// zero-width marks, BOM…). Tests and SQL must write them as escapes. Usage: node scripts/check-hidden-characters.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const ROOTS = ['app', 'server', 'shared', 'tests', 'scripts', 'docker', 'deploy', 'docs']
const EXTENSIONS = new Set(['.ts', '.vue', '.mjs', '.js', '.sql', '.sh', '.md', '.json', '.yml', '.css', '.svg', '.txt'])
const SKIPPED_DIRECTORIES = new Set(['node_modules', '.nuxt', '.output', 'assets-src'])
const HIDDEN_RANGES = [
  [0x00, 0x08], [0x0B, 0x0C], [0x0E, 0x1F], [0x7F, 0x9F], [0xAD, 0xAD], [0x34F, 0x34F], [0x61C, 0x61C], [0x115F, 0x1160],
  [0x17B4, 0x17B5], [0x180B, 0x180F], [0x200B, 0x200F], [0x202A, 0x202E], [0x2060, 0x2064], [0x2066, 0x206F],
  [0x3164, 0x3164], [0xFE00, 0xFE0E], [0xFEFF, 0xFEFF], [0xFFA0, 0xFFA0], [0xFFF0, 0xFFFB],
]

function isHidden(codePoint) {
  return HIDDEN_RANGES.some(([first, last]) => codePoint >= first && codePoint <= last)
}

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return SKIPPED_DIRECTORIES.has(name) ? [] : listFiles(path)
    return EXTENSIONS.has(extname(name)) ? [path] : []
  })
}

const findings = []
for (const file of ROOTS.flatMap(root => listFiles(root))) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    const hidden = [...line].filter(character => isHidden(character.codePointAt(0)))
    if (hidden.length) findings.push(`${file}:${index + 1}: ${hidden.map(character => `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(' ')}`)
  })
}
for (const finding of findings) console.error(finding)
console.log(findings.length ? `${findings.length} line(s) with hidden characters` : 'no hidden characters')
process.exit(findings.length ? 1 : 0)
