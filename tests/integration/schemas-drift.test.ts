import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { buildReportJsonSchema } from '../../packages/core/src/findings/report.js'
import { buildJourneysJsonSchema } from '../../packages/journeys/src/schema.js'

// schemas/ is generated (pnpm build:schemas). This test fails when the
// committed file drifts from the model, so a schema change can never land
// without regenerating the published file.
test('committed report schema matches the zod model', () => {
  const committed = readFileSync(join(process.cwd(), 'schemas/report.v1.json'), 'utf8')
  const generated = `${JSON.stringify(buildReportJsonSchema(), null, 2)}\n`
  expect(generated).toBe(committed)
})

test('committed journeys schema matches the zod model', () => {
  const committed = readFileSync(join(process.cwd(), 'schemas/journeys.v1.json'), 'utf8')
  const generated = `${JSON.stringify(buildJourneysJsonSchema(), null, 2)}\n`
  expect(generated).toBe(committed)
})
