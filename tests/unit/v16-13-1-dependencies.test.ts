import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain ES module of the build, without types
import { buildReport, judgeFindings, listInstalledPackages, parseAudit } from '../../scripts/audit-policy.mjs'

/** 16.13.1: the production tree's dependencies, and the policy the image build applies to them. */
const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const auditLine = (name: string, severity: string, version: string): string => JSON.stringify({
  value: name,
  children: { 'ID': 1, 'Issue': 'issue', 'URL': `https://github.com/advisories/GHSA-${name}`, 'Severity': severity, 'Vulnerable Versions': '<99', 'Tree Versions': [version], 'Dependents': ['some@npm:1.0.0'] },
})

describe('16.13.1 dependency versions', () => {
  it('forces the fixed versions of the packages the audit flagged, inside their own major lines', () => {
    const manifest = JSON.parse(read('package.json'))
    expect(manifest.resolutions).toMatchObject({ 'tar': '^8.1.0', 'cross-spawn': '^7.1.2', 'vite': '^8.4.1', 'node-forge': '^1.4.4', 'nitropack': '^2.14.0' })
    expect(manifest.dependencies.nuxt).toBe('^4.6.4')
    expect(manifest.version).toBe('16.14.1')
  })

  it('keeps no vulnerable resolution in the lockfile', () => {
    const lock = read('yarn.lock')
    for (const entry of ['"tar@npm:^7', '"cross-spawn@npm:^7.0', '"vite@npm:^8.0.0', '"node-forge@npm:^1.4.0']) expect(lock).not.toContain(entry)
  })
})

describe('16.13.1 dependency policy', () => {
  it('reads the audit lines Yarn prints, ignoring anything else', () => {
    const { findings, hasError } = parseAudit(['not json', auditLine('tar', 'high', '7.5.23'), JSON.stringify({ type: 'info', data: 'x' })].join('\n'))
    expect(hasError).toBe(false)
    expect(findings.map((finding: { name: string, severity: string, versions: string[] }) => [finding.name, finding.severity, finding.versions])).toEqual([['tar', 'high', ['7.5.23']]])
  })

  it('refuses any advisory on a direct dependency and moderate or worse on the rest; low transitive ones pass', () => {
    const findings = parseAudit([auditLine('nuxt', 'low', '4.6.4'), auditLine('picomatch', 'moderate', '4.0.7'), auditLine('node-forge', 'low', '1.4.3')].join('\n')).findings
    const judged = judgeFindings(findings, new Set(['nuxt']), new Set(['node-forge@1.4.3']))
    expect(judged.map((item: { name: string, isBlocking: boolean, isInImage: boolean }) => [item.name, item.isBlocking, item.isInImage])).toEqual([
      ['nuxt', true, false], ['picomatch', true, false], ['node-forge', false, true],
    ])
  })

  it('stops the build only when enforced, and says so when the audit could not run', () => {
    const broken = { auditText: auditLine('tar', 'high', '7.5.23'), auditStatus: 1, directNames: new Set<string>(), runtimePackages: new Set<string>() }
    expect(buildReport({ ...broken, mode: 'enforce' }).mustStop).toBe(true)
    expect(buildReport({ ...broken, mode: 'warn' }).mustStop).toBe(false)
    const unreachable = buildReport({ ...broken, auditText: '', mode: 'enforce' })
    expect(unreachable.mustStop).toBe(false)
    expect(unreachable.text).toContain('Result: not checked')
  })

  it('lists every package inside the image, scoped and nested ones too', () => {
    const root = mkdtempSync(join(tmpdir(), 'ln-runtime-'))
    for (const [folder, name, version] of [['@scope/one', '@scope/one', '1.0.0'], ['two', 'two', '2.0.0'], ['two/node_modules/three', 'three', '3.0.0']]) {
      mkdirSync(join(root, folder), { recursive: true })
      writeFileSync(join(root, folder, 'package.json'), JSON.stringify({ name, version }))
    }
    expect([...listInstalledPackages(root)].sort()).toEqual(['@scope/one@1.0.0', 'three@3.0.0', 'two@2.0.0'])
  })

  it('runs after the build, keeps its report in the image and can be relaxed with a build argument', () => {
    const dockerfile = read('Dockerfile')
    expect(dockerfile).toContain('ARG AUDIT_POLICY=enforce')
    expect(dockerfile).toContain('yarn npm audit --environment production --recursive --severity low --no-deprecations --json > /tmp/audit.ndjson')
    expect(dockerfile).toContain('.output/dependency-audit.txt .output/runtime-packages.txt "$AUDIT_POLICY"')
  })
})
