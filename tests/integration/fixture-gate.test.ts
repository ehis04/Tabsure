import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { parse } from 'yaml'
import { type CheckResult, checkPage } from '../../packages/core/src/index.js'

/**
 * The fixture gate: the broken build must produce exactly the findings the
 * defect catalogue promises for the implemented layers, the fixed build
 * none, and repeated runs must be identical. This is the test that keeps
 * every later check honest.
 */

interface Defect {
  id: string
  layer: 'rules' | 'walk' | 'journey' | 'state'
  expectedRule: string
  axeDetectable: boolean
  pages: string[]
}

const catalogue = parse(readFileSync(join(process.cwd(), 'fixtures/defects.yaml'), 'utf8')) as {
  defects: Defect[]
}

const PAGES = ['/', '/products/123', '/basket']

function expectedRulesFor(page: string): Set<string> {
  const rules = new Set<string>()
  for (const defect of catalogue.defects) {
    if (defect.layer === 'rules' && defect.pages.includes(page)) {
      rules.add(defect.expectedRule)
    }
  }
  return rules
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

/** Serves a built fixture flavour with SPA fallback. */
async function serveFixture(flavour: 'broken' | 'fixed'): Promise<{ server: Server; url: string }> {
  const root = join(process.cwd(), 'fixtures/shop/dist', flavour)
  if (!existsSync(join(root, 'index.html'))) {
    throw new Error(`fixture build missing: ${root} — run pnpm build first`)
  }
  const shell = readFileSync(join(root, 'index.html'))
  return new Promise((accept) => {
    const server = createServer((req, res) => {
      // Resolve inside root only: `..` in the URL must never reach the
      // filesystem, and only regular files are served (no directory
      // listings, no EISDIR crashes on /assets).
      const withoutQuery = (req.url ?? '/').split('?')[0] ?? '/'
      const candidate = resolve(root, `.${decodeURIComponent(withoutQuery)}`)
      const inside =
        isAbsolute(candidate) &&
        (candidate === root || relative(root, candidate).startsWith('..') === false)
      if (inside) {
        let stat: ReturnType<typeof statSync> | undefined
        try {
          stat = statSync(candidate)
        } catch {
          stat = undefined
        }
        if (stat?.isFile() === true) {
          res.writeHead(200, {
            'content-type': MIME[extname(candidate)] ?? 'application/octet-stream',
          })
          res.end(readFileSync(candidate))
          return
        }
      }
      // SPA fallback: any unknown route is the app shell.
      res.writeHead(200, { 'content-type': MIME['.html'] ?? 'text/html' })
      res.end(shell)
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      accept({ server, url: `http://127.0.0.1:${port}` })
    })
  })
}

const servers: Server[] = []
let brokenUrl = ''
let fixedUrl = ''

beforeAll(async () => {
  const broken = await serveFixture('broken')
  const fixed = await serveFixture('fixed')
  servers.push(broken.server, fixed.server)
  brokenUrl = broken.url
  fixedUrl = fixed.url
})

afterAll(() => {
  for (const server of servers) server.close()
})

async function runAll(baseUrl: string): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  for (const page of PAGES) {
    results.push(await checkPage(`${baseUrl}${page}`, { toolVersion: 'test' }))
  }
  return results
}

function ruleIds(result: CheckResult): string[] {
  return result.report.findings.map((f) => f.ruleId)
}

test('broken build produces exactly the catalogue findings for the rules layer', async () => {
  for (const page of PAGES) {
    const result = await checkPage(`${brokenUrl}${page}`, { toolVersion: 'test' })
    // Unique rule ids: how many times one rule fires (nine low-contrast
    // prices) is the determinism test's business, not the catalogue's.
    const uniqueRuleIds = [...new Set(ruleIds(result))].sort()
    expect(uniqueRuleIds, `page ${page}`).toEqual([...expectedRulesFor(page)].sort())
    for (const finding of result.report.findings) {
      expect(finding.kind, `${finding.ruleId} on ${page}`).toBe('violation')
    }
  }
})

test('fixed build produces no findings on any page', async () => {
  for (const page of PAGES) {
    const result = await checkPage(`${fixedUrl}${page}`, { toolVersion: 'test' })
    expect(ruleIds(result), `page ${page}`).toEqual([])
    expect(result.failingCount).toBe(0)
  }
})

test('five repeated runs produce identical finding id sets', async () => {
  const runs: string[][] = []
  for (let i = 0; i < 5; i++) {
    const results = await runAll(brokenUrl)
    // No re-sorting here on purpose: checkPage returns findings sorted by
    // id, so this also pins the engine's sorted-output contract.
    runs.push(results.flatMap((r) => r.report.findings.map((f) => f.id)))
  }
  const first = runs[0]
  if (first === undefined) throw new Error('no runs recorded')
  for (const run of runs) {
    expect(run).toEqual(first)
  }
  expect(first.length).toBeGreaterThan(0)
}, 300_000)
