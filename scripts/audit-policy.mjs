#!/usr/bin/env node
/**
 * Dependency policy of the production tree (16.13.1), applied while the image is built:
 *   - a package listed in package.json "dependencies" may have NO advisory at all (any severity);
 *   - any other package of the production tree may only have LOW advisories.
 * Reads the NDJSON written by `yarn npm audit --environment production --recursive --severity low --json`, marks
 * which reported packages end up inside the image (Nitro's output) and writes a readable report.
 *
 * Usage: node scripts/audit-policy.mjs <audit.ndjson> <audit exit code> <runtime node_modules> <report file>
 *          <inventory file> <mode>
 *   mode "enforce" (default): exit 1 when the policy is broken; "warn": report only.
 *   When the audit itself could not run (no network to the registry), the build goes on with a warning.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const BLOCKING_FOR_TRANSITIVE = new Set(['moderate', 'high', 'critical'])
const REPORTED = new Set(['low', 'moderate', 'high', 'critical'])

function unwrapValue(value) {
  if (value && typeof value === 'object' && !Array.isArray(value) && 'value' in value) return unwrapValue(value.value)
  return value
}

function readField(children, wanted) {
  const key = Object.keys(children).find(name => name.toLowerCase().replace(/[^a-z]/g, '') === wanted)
  return key === undefined ? undefined : unwrapValue(children[key])
}

function listAsText(value) {
  if (value === undefined || value === null) return []
  return (Array.isArray(value) ? value : [value]).map(item => String(unwrapValue(item)))
}

/** Every advisory line of the audit (the tree Yarn prints, one JSON object per line), plus whether it failed to run. */
export function parseAudit(text) {
  const findings = []
  let hasError = false
  for (const line of text.split('\n')) {
    let parsed
    try {
      parsed = JSON.parse(line)
    }
    catch {
      continue
    }
    if (parsed?.type === 'error') hasError = true
    const children = parsed?.children
    if (!children || typeof children !== 'object') continue
    findings.push({
      name: String(unwrapValue(parsed.value)),
      advisory: String(readField(children, 'url') ?? readField(children, 'id') ?? ''),
      issue: String(readField(children, 'issue') ?? ''),
      severity: String(readField(children, 'severity') ?? '').toLowerCase(),
      versions: listAsText(readField(children, 'treeversions')),
      dependents: listAsText(readField(children, 'dependents')),
    })
  }
  return { findings, hasError }
}

/** name@version of every package inside a node_modules folder (scoped and nested ones included). */
export function listInstalledPackages(folder, found = new Set()) {
  if (!existsSync(folder)) return found
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    const place = join(folder, entry.name)
    if (entry.name.startsWith('@')) {
      listInstalledPackages(place, found)
      continue
    }
    const manifest = join(place, 'package.json')
    if (existsSync(manifest)) {
      const { name, version } = JSON.parse(readFileSync(manifest, 'utf8'))
      if (name && version) found.add(`${name}@${version}`)
    }
    listInstalledPackages(join(place, 'node_modules'), found)
  }
  return found
}

/** Applies the policy: which findings block, which are only reported. */
export function judgeFindings(findings, directNames, runtimePackages) {
  return findings.filter(finding => REPORTED.has(finding.severity)).map((finding) => {
    const isDirect = directNames.has(finding.name)
    const isInImage = finding.versions.some(version => runtimePackages.has(`${finding.name}@${version}`))
    const isBlocking = isDirect || BLOCKING_FOR_TRANSITIVE.has(finding.severity)
    return { ...finding, isDirect, isInImage, isBlocking }
  })
}

function describeFinding(judged) {
  const kind = judged.isDirect ? 'direct' : 'transitive'
  const place = judged.isInImage ? 'inside the image' : 'build only'
  const verdict = judged.isBlocking ? 'BREAKS THE POLICY' : 'allowed (low, transitive)'
  return `  ${judged.name}@${judged.versions.join(',') || '?'}  ${judged.severity}  ${kind}  ${place}  ${verdict}\n`
    + `    ${judged.advisory}  ${judged.issue}\n    via: ${judged.dependents.slice(0, 4).join(' | ') || '?'}`
}

/** The report's text and whether the build must stop. */
export function buildReport({ auditText, auditStatus, directNames, runtimePackages, mode }) {
  const { findings, hasError } = parseAudit(auditText)
  const judged = judgeFindings(findings, directNames, runtimePackages)
  const blocking = judged.filter(item => item.isBlocking)
  const couldNotRun = auditStatus !== 0 && findings.length === 0
  const lines = [`Dependency policy (production tree): direct packages without advisories, the rest only low ones.`]
  lines.push(`Packages inside the image: ${runtimePackages.size}. Advisories reported: ${judged.length}.`)
  if (couldNotRun || hasError) lines.push('WARNING: the audit could not run completely (no access to the registry?): the policy was NOT checked.')
  for (const item of judged) lines.push(describeFinding(item))
  if (blocking.length > 0) lines.push(`Result: ${blocking.length} advisories break the policy.`)
  else lines.push(couldNotRun || hasError ? 'Result: not checked (the audit was not available).' : 'Result: policy met.')
  const mustStop = blocking.length > 0 && mode !== 'warn'
  if (blocking.length > 0) lines.push(mustStop ? 'The build stops here. To build anyway: --build-arg AUDIT_POLICY=warn' : 'AUDIT_POLICY=warn: the build goes on.')
  return { text: `${lines.join('\n')}\n`, mustStop }
}

function runFromCommandLine() {
  const [auditFile, statusText, runtimeFolder, reportFile, inventoryFile, mode = 'enforce'] = process.argv.slice(2)
  const runtimePackages = listInstalledPackages(runtimeFolder)
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
  const { text, mustStop } = buildReport({
    auditText: existsSync(auditFile) ? readFileSync(auditFile, 'utf8') : '',
    auditStatus: Number(statusText) || 0,
    directNames: new Set(Object.keys(manifest.dependencies ?? {})),
    runtimePackages,
    mode: mode.toLowerCase(),
  })
  process.stdout.write(text)
  if (reportFile) writeFileSync(reportFile, text)
  if (inventoryFile) writeFileSync(inventoryFile, `${[...runtimePackages].sort().join('\n')}\n`)
  if (mustStop) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) runFromCommandLine()
