#!/usr/bin/env node
import { program } from './program.js'

// Usage errors (missing argument, unknown option) are config errors: the
// architecture reserves exit code 2 for them, not commander's default 1
// (which collides with "failing findings"). Help and version keep their
// normal behaviour. The override must cover every command, not just the
// program: each command instance owns its own exit callback.
function exitOnUsageError(error: { code?: string; message: string }): void {
  if (
    error.code === 'commander.help' ||
    error.code === 'commander.helpDisplayed' ||
    error.code === 'commander.version' ||
    error.code === 'commander.versionOption'
  ) {
    return
  }
  process.stderr.write(`${error.message}\n`)
  process.exit(2)
}

for (const command of [program, ...program.commands]) {
  command.exitOverride(exitOnUsageError)
}

program.parse()
