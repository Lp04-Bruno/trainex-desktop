import { expect, it } from 'vitest'
import { inputs } from './ipcInput'

it('accepts what the window sends', () => {
  const login = { username: 'u', password: 'p', stay: true }
  expect(inputs.signIn.safeParse(login).success).toBe(true)
  expect(inputs.exportSchedule.safeParse('csv').success).toBe(true)
})

it.each([
  ['a login without password', inputs.signIn, { username: 'u', stay: true }],
  ['another file type', inputs.exportSchedule, 'exe'],
  ['a setting that the page must not change', inputs.changeSettings, { username: 'u' }],
  ['an unknown theme', inputs.changeSettings, { theme: 'pink' }],
  ['no input at all', inputs.signIn, undefined]
])('rejects %s', (_name, schema, input) => {
  expect(schema.safeParse(input).success).toBe(false)
})
