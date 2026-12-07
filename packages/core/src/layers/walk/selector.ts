import type { Page } from 'playwright'

/**
 * Best-effort CSS-ish selector for EVIDENCE ONLY: ids when present, a short
 * nth-of-type chain otherwise. Never part of a stable finding id, never
 * used to locate controls — the accessibility tree does that.
 */
export async function describeAllElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const describe = (el: Element): string => {
      if (el.id !== '') return `#${el.id}`
      const chain: string[] = []
      let current: Element | null = el
      while (current !== null && chain.length < 4) {
        const tag = current.tagName.toLowerCase()
        const parent: Element | null = current.parentElement
        if (parent === null) {
          chain.unshift(tag)
        } else {
          const siblings = [...parent.children].filter((c) => c.tagName === current?.tagName)
          const position = siblings.indexOf(current) + 1
          chain.unshift(`${tag}:nth-of-type(${position})`)
        }
        current = parent
      }
      return chain.join(' > ')
    }
    return [...document.querySelectorAll('*')].map((el) => describe(el))
  })
}
