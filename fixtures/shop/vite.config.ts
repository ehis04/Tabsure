import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const shopRoot = dirname(fileURLToPath(import.meta.url))

/**
 * A defect id in VITE_DEFECTS that the catalogue does not know is a typo,
 * and a typo would silently produce a clean build — the worst outcome for a
 * test bed. So the ids are checked at build time against
 * fixtures/defects.yaml (read as text: no dependency on a yaml parser here).
 */
function knownDefectIds(): Set<string> {
  const catalogue = readFileSync(join(shopRoot, '..', 'defects.yaml'), 'utf8')
  const ids = new Set<string>()
  for (const match of catalogue.matchAll(/^  - id: ([a-z0-9-]+)$/gm)) {
    const id = match[1]
    if (id !== undefined) ids.add(id)
  }
  return ids
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, shopRoot, 'VITE_')
  const defects = env.VITE_DEFECTS
  if (defects !== undefined && defects !== 'all' && defects !== 'none') {
    const known = knownDefectIds()
    const unknown = defects.split(',').map((id) => id.trim()).filter((id) => !known.has(id))
    if (unknown.length > 0) {
      throw new Error(`VITE_DEFECTS has ids not in fixtures/defects.yaml: ${unknown.join(', ')}`)
    }
  }
  return {
    plugins: [react()],
    appType: 'spa',
  }
})
