import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { runReportSchemaV1 } from '../../packages/core/src/findings/report.js'

const CLI = join(process.cwd(), 'packages/cli/dist/main.js')

const SHELL = (body: string) =>
  `<!DOCTYPE html><html lang="en"><head><title>Shop</title></head><body>${body}</body></html>`

const BROKEN = SHELL(
  '<main><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><button></button></main>',
)
const CLEAN = SHELL(
  '<main><img alt="Logo" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><button>Save</button></main>',
)

function serve(html: string): Promise<{ server: Server; url: string }> {
  return new Promise((resolve) => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html' })
      res.end(html)
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      resolve({ server, url: `http://127.0.0.1:${port}/` })
    })
  })
}

const servers: Server[] = []
afterAll(() => {
  for (const server of servers) server.close()
})

function runCli(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const proc = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, NO_COLOR: '1' } })
    let stdout = ''
    let stderr = ''
    proc.stdout.on('data', (c) => {
      stdout += c
    })
    proc.stderr.on('data', (c) => {
      stderr += c
    })
    proc.on('close', (code) => resolve({ code: code ?? -1, stdout, stderr }))
  })
}

test('check reports axe defects on a broken page and exits 1', async () => {
  const { server, url } = await serve(BROKEN)
  servers.push(server)
  const outDir = mkdtempSync(join(tmpdir(), 'tabsure-cli-'))

  const { code, stdout } = await runCli(['check', url, '--out', outDir])
  expect(code).toBe(1)
  expect(stdout).toContain('axe/image-alt')
  expect(stdout).toContain('axe/button-name')

  const report = runReportSchemaV1.parse(
    JSON.parse(readFileSync(join(outDir, 'tabsure-report.json'), 'utf8')),
  )
  expect(report.schemaVersion).toBe(1)
  expect(report.findings.some((f) => f.ruleId === 'axe/image-alt')).toBe(true)
  rmSync(outDir, { recursive: true, force: true })
})

test('check exits 0 on a clean page', async () => {
  const { server, url } = await serve(CLEAN)
  servers.push(server)
  const outDir = mkdtempSync(join(tmpdir(), 'tabsure-cli-'))

  const { code, stdout } = await runCli(['check', url, '--out', outDir])
  expect(code).toBe(0)
  expect(stdout).toContain('0 violations')
  rmSync(outDir, { recursive: true, force: true })
})

test('check exits 3 when the app cannot be reached', async () => {
  // Chromium refuses port 1 as an unsafe port (net::ERR_UNSAFE_PORT)
  // without connecting, so this probes the navigation-failure path.
  const { code, stderr } = await runCli([
    'check',
    'http://127.0.0.1:1/',
    '--out',
    mkdtempSync(join(tmpdir(), 'tabsure-cli-')),
  ])
  expect(code).toBe(3)
  expect(stderr).toContain('could not be reached')
})

test('check exits 2 on a target that is not a http url', async () => {
  const { code, stderr } = await runCli([
    'check',
    'ftp://example.com/',
    '--out',
    mkdtempSync(join(tmpdir(), 'tabsure-cli-')),
  ])
  expect(code).toBe(2)
  expect(stderr).toContain('not a valid http(s) URL')
})

test('check --quiet prints nothing but still writes the report and exits on findings', async () => {
  const { server, url } = await serve(BROKEN)
  servers.push(server)
  const outDir = mkdtempSync(join(tmpdir(), 'tabsure-cli-'))

  const { code, stdout } = await runCli(['check', url, '--quiet', '--out', outDir])
  expect(code).toBe(1)
  expect(stdout).toBe('')

  const report = runReportSchemaV1.parse(
    JSON.parse(readFileSync(join(outDir, 'tabsure-report.json'), 'utf8')),
  )
  expect(report.findings.length).toBeGreaterThan(0)
  rmSync(outDir, { recursive: true, force: true })
})

test('usage errors exit 2, not 1', async () => {
  const missing = await runCli(['check'])
  expect(missing.code).toBe(2)
  expect(missing.stderr).toContain('missing')

  const unknownOption = await runCli(['check', 'http://example.com/', '--nope'])
  expect(unknownOption.code).toBe(2)
})

test('an unwritable --out path exits 2', async () => {
  const { server, url } = await serve(CLEAN)
  servers.push(server)
  // /dev/null is a file, so mkdir on a path under it fails.
  const { code, stderr } = await runCli(['check', url, '--out', '/dev/null/sub'])
  expect(code).toBe(2)
  expect(stderr).toContain('could not write the report')
})

test('check --json prints a report that parses', async () => {
  const { server, url } = await serve(BROKEN)
  servers.push(server)
  const outDir = mkdtempSync(join(tmpdir(), 'tabsure-cli-'))

  const { code, stdout } = await runCli(['check', url, '--json', '--out', outDir])
  expect(code).toBe(1)
  const printed = runReportSchemaV1.parse(JSON.parse(stdout))
  expect(printed.axe).toMatch(/^4\./)
  rmSync(outDir, { recursive: true, force: true })
})
