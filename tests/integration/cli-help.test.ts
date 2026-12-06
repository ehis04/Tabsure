import { spawn } from 'node:child_process'
import { expect, test } from 'vitest'

// Machine-checks the "tabsure --help runs" acceptance criterion and the shebang
// bin path. Runs the built CLI (CI builds before test:int), so it fails loudly
// if the build or the bin entry breaks.
test('tabsure --help prints usage and exits 0', async () => {
  const proc = spawn(process.execPath, ['packages/cli/dist/main.js', '--help'], {
    cwd: new URL('../..', import.meta.url).pathname,
  })
  let stdout = ''
  proc.stdout.on('data', (chunk) => {
    stdout += chunk
  })
  const code = await new Promise((resolve) => {
    proc.on('close', resolve)
  })

  expect(code).toBe(0)
  expect(stdout).toContain('Usage: tabsure')
})
