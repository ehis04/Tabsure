#!/usr/bin/env node
// Regenerates schemas/ from the zod models. Run `pnpm build:schemas`.
// schemas/ is generated output: never edit it by hand (see AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildReportJsonSchema } from '../packages/core/dist/index.js'
import { buildJourneysJsonSchema } from '../packages/journeys/dist/index.js'

const outDir = join(process.cwd(), 'schemas')
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'report.v1.json'), `${JSON.stringify(buildReportJsonSchema(), null, 2)}\n`)
console.log('schemas/report.v1.json written')
writeFileSync(join(outDir, 'journeys.v1.json'), `${JSON.stringify(buildJourneysJsonSchema(), null, 2)}\n`)
console.log('schemas/journeys.v1.json written')
