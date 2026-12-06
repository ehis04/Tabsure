import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { AppUnreachableError, type CheckResult, checkPage, InvalidTargetError } from '@tabsure/core'
import type { Command } from 'commander'
import { TOOL_VERSION } from '../version.js'
import { formatSummary } from './summary.js'

export interface CheckOptions {
  quiet?: boolean
  json?: boolean
  out?: string
}

export const REPORT_FILENAME = 'tabsure-report.json'

export function registerCheck(program: Command): void {
  program
    .command('check <url>')
    .description('Run the implemented check layers on one page and write the report')
    .option('--quiet', 'suppress the summary; errors still print')
    .option('--json', 'print the full report JSON to stdout')
    .option('--out <dir>', 'report output directory', '.tabsure')
    .action(async (url: string, options: CheckOptions) => {
      let result: CheckResult
      try {
        result = await checkPage(url, { toolVersion: TOOL_VERSION })
      } catch (error) {
        if (error instanceof InvalidTargetError) {
          process.stderr.write(`error: ${error.message}\n`)
          process.exitCode = 2
          return
        }
        if (error instanceof AppUnreachableError) {
          process.stderr.write(`error: ${error.message}\n`)
          process.exitCode = 3
          return
        }
        throw error
      }

      const outDir = options.out === undefined ? '.tabsure' : options.out
      const reportPath = join(resolve(outDir), REPORT_FILENAME)
      try {
        await mkdir(resolve(outDir), { recursive: true })
        await writeFile(reportPath, `${JSON.stringify(result.report, null, 2)}\n`)
      } catch (error) {
        // A bad --out path is a config error, not a failed check.
        process.stderr.write(
          `error: could not write the report to ${reportPath}: ${String(error)}\n`,
        )
        process.exitCode = 2
        return
      }

      if (options.json === true) {
        process.stdout.write(`${JSON.stringify(result.report, null, 2)}\n`)
      } else if (options.quiet !== true) {
        process.stdout.write(formatSummary(url, result, reportPath))
      }

      process.exitCode = result.failingCount > 0 ? 1 : 0
    })
}
