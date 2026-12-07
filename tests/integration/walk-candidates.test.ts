import { afterAll, beforeAll, expect, test } from 'vitest'
import {
  discoverCandidates,
  type InteractiveCandidate,
} from '../../packages/core/src/layers/walk/candidates.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'
import { type ServedStatic, serveStatic } from './helpers/serve-static.js'

/**
 * Candidate discovery: every element a mouse user could operate, found
 * through the accessibility tree, CDP pointer listeners, and cursor styling.
 * Each fixture page pins one source's contribution.
 */

const served: ServedStatic[] = []
let baseUrl = ''

beforeAll(async () => {
  const pages = await serveStatic('fixtures/pages', 'native-button.html')
  served.push(pages)
  baseUrl = pages.url
})

afterAll(() => {
  for (const s of served) s.server.close()
})

async function candidatesFor(page: string): Promise<InteractiveCandidate[]> {
  const session = new BrowserSession()
  try {
    return await session.withPage(async (browserPage) => {
      await browserPage.goto(`${baseUrl}/${page}`)
      await waitForStable(browserPage)
      return discoverCandidates(browserPage)
    })
  } finally {
    await session.close()
  }
}

test('a native button is a tree-role candidate', async () => {
  const candidates = await candidatesFor('native-button.html')
  const button = candidates.find((c) => c.role === 'button')
  expect(button?.name).toBe('Do the thing')
  expect(button?.reasons).toContain('tree-role')
  expect(button?.locatorKey).toBe('main>button:"Do the thing"#0')
})

test('a clickable div is a pointer-listener candidate', async () => {
  const candidates = await candidatesFor('clickable-div.html')
  const div = candidates.find((c) => c.selector === '#card')
  expect(div).toBeDefined()
  expect(div?.reasons).toContain('pointer-listener')
  // The clean twin is a real button: tree-role, and no pointer-listener is
  // needed for it to be discovered.
  const clean = await candidatesFor('clickable-div-clean.html')
  const button = clean.find((c) => c.role === 'button')
  expect(button?.name).toBe('Do the thing')
  expect(button?.reasons).toEqual(['tree-role'])
})

test('a link without href is not a candidate; a real link is', async () => {
  const fake = await candidatesFor('link-without-href.html')
  expect(fake.some((c) => c.role === 'link')).toBe(false)

  const real = await candidatesFor('link-with-href.html')
  const link = real.find((c) => c.role === 'link')
  expect(link?.name).toBe('terms')
})

test('a tabindex=-1 control is not a candidate', async () => {
  const candidates = await candidatesFor('tabindex-control.html')
  expect(candidates.some((c) => c.selector === '#spot')).toBe(false)
})

test('cursor: pointer alone makes a candidate', async () => {
  const session = new BrowserSession()
  try {
    const candidates = await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent('<main><span class="looks-clickable">Share</span></main><style>.looks-clickable { cursor: pointer }</style>')}`,
      )
      await waitForStable(page)
      return discoverCandidates(page)
    })
    // A bare span is not a named AX node — its text is — so the candidate
    // carries unknown role and name, with the styling as the only reason.
    const span = candidates.find((c) => c.selector.endsWith('span:nth-of-type(1)'))
    expect(span?.reasons).toEqual(['cursor-pointer'])
    expect(span?.role).toBe('unknown')
    expect(span?.name).toBe('')
  } finally {
    await session.close()
  }
})

test('discovery is deterministic', async () => {
  const first = await candidatesFor('clickable-div.html')
  const second = await candidatesFor('clickable-div.html')
  expect(second.map((c) => c.locatorKey)).toEqual(first.map((c) => c.locatorKey))
})
