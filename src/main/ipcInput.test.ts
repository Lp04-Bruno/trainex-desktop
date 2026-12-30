import { expect, it } from 'vitest'
import { inputs } from './ipcInput'

const file = { format: 'csv', suggestedName: 'trainex-events-20261221-0805.csv', content: 'a,b' }

it('accepts what the window sends', () => {
  const login = { username: 'u', password: 'p', stay: true }
  expect(inputs.signIn.safeParse(login).success).toBe(true)
  expect(inputs.exportFile.safeParse(file).success).toBe(true)
})

it.each([
  ['a login without password', inputs.signIn, { username: 'u', stay: true }],
  ['a file name that leaves the folder', inputs.exportFile, { ...file, suggestedName: '../a.csv' }],
  ['a file name with a drive', inputs.exportFile, { ...file, suggestedName: 'C:\\a.csv' }],
  ['another file type', inputs.exportFile, { ...file, suggestedName: 'a.exe' }],
  ['a setting that the page must not change', inputs.changeSettings, { username: 'u' }],
  ['an unknown theme', inputs.changeSettings, { theme: 'pink' }],
  ['no input at all', inputs.signIn, undefined]
])('rejects %s', (_name, schema, input) => {
  expect(schema.safeParse(input).success).toBe(false)
})
