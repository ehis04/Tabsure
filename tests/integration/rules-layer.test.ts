import { expect, test } from 'vitest'
import { type Finding, findingSchema } from '../../packages/core/src/findings/model.js'
import { runRulesLayer } from '../../packages/core/src/layers/rules/index.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'

const PAGE_SHELL = (lang: string, title: string, body: string) =>
  `<!DOCTYPE html><html lang="${lang}"><head><title>${title}</title></head><body>${body}</body></html>`

const BROKEN = PAGE_SHELL(
  'en',
  'Shop',
  `<main>
  <h1>Shop</h1>
  <img id="logo" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
  <form>
    <button id="save" type="submit"></button>
  </form>
  <iframe id="frame" title="Widget frame" src="data:text/html,%3Cbutton%3E%3C/button%3E"></iframe>
  <my-widget id="widget"></my-widget>
  <script>
    customElements.define('my-widget', class extends HTMLElement {
      constructor() {
        super()
        const shadow = this.attachShadow({ mode: 'open' })
        const button = document.createElement('button')
        shadow.append(button)
      }
    })
  </script>
</main>`,
)

const CLEAN = PAGE_SHELL(
  'en',
  'Shop',
  `<main>
  <h1>Shop</h1>
  <img id="logo" alt="Tabsure logo" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
  <form>
    <button id="save" type="submit">Save</button>
  </form>
</main>`,
)

function ruleIds(findings: Finding[]): string[] {
  return findings.map((f) => f.ruleId)
}

test('rules layer reports axe defects on a broken page', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(`data:text/html,${encodeURIComponent(BROKEN)}`)
      await waitForStable(page)
      return runRulesLayer(page, 'http://localhost:4173/')
    })

    expect(result.axeVersion).toMatch(/^4\./)
    expect(ruleIds(result.findings)).toContain('axe/image-alt')
    expect(ruleIds(result.findings)).toContain('axe/button-name')
    for (const finding of result.findings) {
      expect(findingSchema.safeParse(finding).success).toBe(true)
      expect(finding.layer).toBe('rules')
    }
    const imageAlt = result.findings.find((f) => f.ruleId === 'axe/image-alt')
    expect(imageAlt?.element.role).toBe('image')
    expect(imageAlt?.element.locatorKey).toBeDefined()
    expect(imageAlt?.wcag).toContain('1.1.1')
    // Frame and shadow-piercing targets neither crash nor enrich from the
    // wrong document: any finding they produce falls back to an unknown role.
    for (const finding of result.findings) {
      if (
        finding.element.selector.includes('frame') ||
        finding.element.selector.includes('my-widget')
      ) {
        expect(finding.element.role).toBe('unknown')
      }
    }
  } finally {
    await session.close()
  }
})

test('rules layer is silent on a clean page', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(`data:text/html,${encodeURIComponent(CLEAN)}`)
      await waitForStable(page)
      return runRulesLayer(page, 'http://localhost:4173/')
    })
    expect(result.findings).toEqual([])
  } finally {
    await session.close()
  }
})

test('repeated runs produce identical finding id sets', async () => {
  const session = new BrowserSession()
  try {
    const runs: string[][] = []
    for (let i = 0; i < 2; i++) {
      const result = await session.withPage(async (page) => {
        await page.goto(`data:text/html,${encodeURIComponent(BROKEN)}`)
        await waitForStable(page)
        return runRulesLayer(page, 'http://localhost:4173/')
      })
      runs.push(result.findings.map((f) => f.id))
    }
    expect(runs[0]).toEqual(runs[1])
  } finally {
    await session.close()
  }
})
