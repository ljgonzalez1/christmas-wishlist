#!/usr/bin/env node
// Every data-entry label says whether its field is required (red asterisk) or optional ("(optional)"): part of
// `yarn lint`. A label is fine when it contains <RequiredMark>, when its <FormField>/<EntryListField> has `required`
// or `optional`, or when it is marked `data-no-mark` (filters, sliders and other controls that are not data entry).
// PasswordField (required unless `optional`), PhoneField (`is-required`) and EntryListField (`required`) mark themselves.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SELF_MARKING = new Set(['RangeField', 'PasswordField', 'PhoneField', 'EntryListField'])

function listVueFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return listVueFiles(path)
    return name.endsWith('.vue') ? [path] : []
  })
}

function findLineNumber(text, index) {
  return text.slice(0, index).split('\n').length
}

function findProblems(path) {
  const text = readFileSync(path, 'utf8')
  const templateStart = text.indexOf('<template>')
  if (templateStart < 0) return []
  const template = text.slice(templateStart)
  const problems = []
  for (const match of template.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)) {
    const [, attributes, body] = match
    if (!/class="label(?:\s|")/.test(attributes)) continue
    if (body.includes('RequiredMark') || attributes.includes('data-no-mark')) continue
    problems.push(`${findLineNumber(text, templateStart + match.index)}: label without "*" or "(optional)"`)
  }
  for (const match of template.matchAll(/<(FormField|EntryListField)\b([^>]*)>/g)) {
    const [, tag, attributes] = match
    if (SELF_MARKING.has(tag) || /(^|\s):?(required|optional)\b|data-no-mark/.test(attributes)) continue
    problems.push(`${findLineNumber(text, templateStart + match.index)}: <${tag}> without required/optional`)
  }
  return problems.map(problem => `${relative('.', path)}:${problem}`)
}

const problems = listVueFiles('app').flatMap(findProblems)
if (problems.length > 0) {
  console.error(`✖ field marks:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log('✔ field marks: every data-entry label says required or optional')
