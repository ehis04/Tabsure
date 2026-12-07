import type { CheckResult } from '@tabsure/core'

/**
 * One line per finding, grouped by kind in the header. Plain text so it works
 * everywhere; the HTML report (M4) is where the rich presentation lives.
 */
export function formatSummary(url: string, result: CheckResult, reportPath: string): string {
  const { findings } = result.report
  const violations = findings.filter((f) => f.kind === 'violation')
  const needsReview = findings.filter((f) => f.kind === 'needs-review')
  const bestPractice = findings.filter((f) => f.kind === 'best-practice')

  const lines: string[] = [`tabsure check ${url}`]
  const counts = [
    `${violations.length} violation${violations.length === 1 ? '' : 's'}`,
    `${needsReview.length} needs-review`,
    `${bestPractice.length} best-practice`,
  ]
  lines.push(counts.join(', '))

  for (const finding of findings) {
    const wcag = finding.wcag.length > 0 ? finding.wcag.join(' ') : 'best-practice'
    const message =
      finding.message.length > 72 ? `${finding.message.slice(0, 69)}...` : finding.message
    lines.push(
      `  ${finding.severity.padEnd(8)} ${wcag.padEnd(14)} ${finding.ruleId}  ${finding.element.locatorKey}  ${message}`,
    )
  }

  lines.push(`report: ${reportPath}`)
  return `${lines.join('\n')}\n`
}
