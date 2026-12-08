#!/usr/bin/env node
// Validates fixtures/defects.yaml: ids are unique kebab-case, every entry
// maps to a WCAG criterion the engine knows, layers and expected rules are
// consistent, and provenance is recorded. Run: pnpm fixtures:validate
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

const LAYERS = ['rules', 'walk', 'journey', 'state']
const file = join(process.cwd(), 'fixtures/defects.yaml')
// The criteria the engine knows, read from the single source of truth
// (packages/core/src/wcag/map.ts) as text, so this script needs no build step.
const mapSource = readFileSync(join(process.cwd(), 'packages/core/src/wcag/map.ts'), 'utf8')
const knownCriteria = new Set()
for (const match of mapSource.matchAll(/'(\d+\.\d+\.\d{1,2})'/g)) {
  knownCriteria.add(match[1])
}
if (knownCriteria.size < 80) {
  console.error(`✖ could not read WCAG criteria from packages/core/src/wcag/map.ts (found ${knownCriteria.size})`)
  process.exit(2)
}
const doc = parse(readFileSync(file, 'utf8'))

const failures = []
function fail(message) {
  failures.push(message)
}

if (doc.version !== 1) fail('top-level version must be 1')
if (!Array.isArray(doc.defects) || doc.defects.length === 0) {
  fail('defects must be a non-empty list')
} else {
  const ids = new Set()
  for (const defect of doc.defects) {
    const where = `defect ${defect.id ?? '(missing id)'}`
    if (typeof defect.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(defect.id)) {
      fail(`${where}: id must be kebab-case`)
      continue
    }
    if (ids.has(defect.id)) fail(`${where}: duplicate id`)
    ids.add(defect.id)
    if (typeof defect.description !== 'string' || defect.description.length === 0) {
      fail(`${where}: description missing`)
    }
    if (typeof defect.component !== 'string' || defect.component.length === 0) {
      fail(`${where}: component missing`)
    }
    if (
      !Array.isArray(defect.wcag) ||
      defect.wcag.length === 0 ||
      !defect.wcag.every((id) => typeof id === 'string')
    ) {
      fail(`${where}: wcag must be a non-empty list of strings`)
    } else {
      for (const id of defect.wcag) {
        if (!knownCriteria.has(id)) fail(`${where}: unknown WCAG criterion ${id}`)
      }
    }
    if (!LAYERS.includes(defect.layer)) fail(`${where}: layer must be one of ${LAYERS.join(', ')}`)
    if (typeof defect.expectedRule !== 'string' || defect.expectedRule.length === 0) {
      fail(`${where}: expectedRule missing`)
    } else {
      const prefix = defect.layer === 'rules' ? 'axe/' : `${defect.layer}/`
      if (!defect.expectedRule.startsWith(prefix)) {
        fail(`${where}: expectedRule must start with ${prefix}`)
      }
    }
    if (typeof defect.axeDetectable !== 'boolean') {
      fail(`${where}: axeDetectable must be true or false`)
    } else {
      // Pairing invariant: axeDetectable marks defects axe-core alone can
      // catch, which is exactly the ones expecting an axe/* rule. A single
      // flipped flag would silently shrink the Gate A axe-blind count.
      const isAxeRule = String(defect.expectedRule).startsWith('axe/')
      if (defect.axeDetectable !== isAxeRule) {
        fail(`${where}: axeDetectable must be true exactly when expectedRule starts with axe/`)
      }
    }
    if (
      !Array.isArray(defect.pages) ||
      defect.pages.length === 0 ||
      !defect.pages.every((p) => typeof p === 'string' && p.startsWith('/'))
    ) {
      fail(`${where}: pages must be a non-empty list of app routes`)
    }
    if (defect.source !== 'designed' && !String(defect.source).startsWith('run:')) {
      fail(`${where}: source must be "designed" or a run id ("run:<id>")`)
    }
    if (defect.journeyStep !== undefined && typeof defect.journeyStep !== 'number') {
      fail(`${where}: journeyStep must be a number when present`)
    }
  }
}

if (failures.length > 0) {
  console.error('✖ defects.yaml has problems:')
  for (const failure of failures) console.error(`  ${failure}`)
  process.exit(1)
}
console.log(`defects.yaml ok (${doc.defects.length} defects)`)
