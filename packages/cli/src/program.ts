import { TOOL_VERSION } from '@tabsure/core'
import { Command } from 'commander'
import { registerCheck } from './commands/check.js'

const description =
  'Checks whether keyboard and screen reader users can complete the key journeys in a web app, with evidence mapped to WCAG 2.2.'

const program = new Command()
program.name('tabsure').description(description).version(TOOL_VERSION)
registerCheck(program)

export { program }
