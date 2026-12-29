import { expect, it } from 'vitest'
import { exportFileSchema, signInSchema } from './ipcInput'

const file = { format: 'csv', suggestedName: 'trainex-events-20261221-0805.csv', content: 'a,b' }

it('accepts what the window sends', () => {
  const login = { username: 'u', password: 'p', stay: true }
  expect(signInSchema.safeParse(login).success).toBe(true)
  expect(exportFileSchema.safeParse(file).success).toBe(true)
})

it.each([
  ['a login without password', signInSchema, { username: 'u', stay: true }],
  ['a file name that leaves the folder', exportFileSchema, { ...file, suggestedName: '../a.csv' }],
  ['a file name with a drive', exportFileSchema, { ...file, suggestedName: 'C:\\a.csv' }],
  ['another file type', exportFileSchema, { ...file, suggestedName: 'a.exe' }],
  ['no input at all', signInSchema, undefined]
])('rejects %s', (_name, schema, input) => {
  expect(schema.safeParse(input).success).toBe(false)
})
