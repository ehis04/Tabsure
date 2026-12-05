import { expect, test } from 'vitest'
import { program } from './program.js'

test('the cli program is named tabsure', () => {
  expect(program.name()).toBe('tabsure')
})
