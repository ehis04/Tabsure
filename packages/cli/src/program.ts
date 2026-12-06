import { program } from 'commander'

const description =
  'Checks whether keyboard and screen reader users can complete the key journeys in a web app, with evidence mapped to WCAG 2.2.'

program.name('tabsure').description(description).version('0.0.0')

export { program }
