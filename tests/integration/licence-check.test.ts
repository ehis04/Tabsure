import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// Pins the licence matcher's behaviour with seeded samples, since today's real
// production tree is only MIT and would not exercise the failure paths.
const script = join(process.cwd(), 'scripts/check-licences.mjs')

async function runCheck(licences: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), 'tabsure-licences-'))
  const file = join(dir, 'licences.json')
  writeFileSync(file, JSON.stringify(licences))
  const proc = spawn(process.execPath, [script, file])
  let stderr = ''
  proc.stderr.on('data', (chunk) => {
    stderr += chunk
  })
  const code = await new Promise((resolve) => {
    proc.on('close', resolve)
  })
  return { code, stderr }
}

test('accepts permissive licences in both pnpm output shapes', async () => {
  const objectForm = await runCheck({
    MIT: [{ name: 'commander', versions: ['15.1.0'] }],
    'Apache License 2.0': [{ name: 'some-apache-pkg', versions: ['1.0.0'] }],
  })
  expect(objectForm.code).toBe(0)

  const stringForm = await runCheck({ 'BSD-3-Clause': ['pkg@1.0.0'] })
  expect(stringForm.code).toBe(0)
})

test('fails on copyleft and unknown licences, naming the package', async () => {
  for (const licence of ['GPL-3.0-only', 'AGPL-3.0-only', 'LGPL-3.0-only', 'Unknown Licence']) {
    const { code, stderr } = await runCheck({
      [licence]: [{ name: 'evil-pkg', versions: ['1.0.0'] }],
    })
    expect(code, licence).toBe(1)
    expect(stderr, licence).toContain('evil-pkg')
  }
})

test('dual licences pass on the allowed side, conjunctive ones fail', async () => {
  const reversedDual = await runCheck({
    'GPL-3.0-or-later OR MIT': [{ name: 'dual-pkg', versions: ['1.0.0'] }],
  })
  expect(reversedDual.code).toBe(0)

  const parenthesised = await runCheck({
    '(MIT OR Apache-2.0)': [{ name: 'paren-pkg', versions: ['1.0.0'] }],
  })
  expect(parenthesised.code).toBe(0)

  const conjunctive = await runCheck({
    'GPL-3.0-only AND MIT': [{ name: 'and-pkg', versions: ['1.0.0'] }],
  })
  expect(conjunctive.code).toBe(1)
})

test('empty licence tree and missing argument behave as documented', async () => {
  const empty = await runCheck({})
  expect(empty.code).toBe(0)

  const noArg = spawn(process.execPath, [script])
  const code = await new Promise((resolve) => {
    noArg.on('close', resolve)
  })
  expect(code).toBe(2)
})
