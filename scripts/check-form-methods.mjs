#!/usr/bin/env node
// Every <form> of the app posts its body (method="post"): part of `yarn lint`. A form submitted before its page
// took over (JavaScript off, a slow first load) would otherwise go as GET and put every field — a password
// included — in the address, the history and the proxies' logs.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

function listVueFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return listVueFiles(path)
    return name.endsWith('.vue') ? [path] : []
  })
}

const problems = []
for (const path of listVueFiles('app')) {
  const text = readFileSync(path, 'utf8')
  for (const match of text.matchAll(/<form\b([^>]*)>/g)) {
    if (!/\bmethod="post"/.test(match[1] ?? '')) problems.push(`${relative('.', path)}:${text.slice(0, match.index).split('\n').length} <form> without method="post"`)
  }
}
if (problems.length) {
  console.error(`✖ forms:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log('✔ forms: every <form> posts its body')
