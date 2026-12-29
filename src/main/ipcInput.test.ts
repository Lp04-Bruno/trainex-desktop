import { expect, it } from 'vitest'
import { exportFileSchema, signInSchema, syncDateSchema } from './ipcInput'

const date = { day: 21, month: 12, year: 2026 }
const file = { format: 'csv', suggestedName: 'trainex-events-20261221-0805.csv', content: 'a,b' }

it('accepts what the window sends', () => {
  expect(syncDateSchema.safeParse(date).success).toBe(true)
  const login = { username: 'u', password: 'p', stay: true }
  expect(signInSchema.safeParse({ ...date, ...login }).success).toBe(true)
  expect(exportFileSchema.safeParse(file).success).toBe(true)
})

it.each([
  ['a month that does not exist', syncDateSchema, { ...date, month: 13 }],
  ['an emptied date field', syncDateSchema, { ...date, day: Number('') }],
  ['a login without password', signInSchema, { ...date, username: 'u', stay: true }],
  ['a file name that leaves the folder', exportFileSchema, { ...file, suggestedName: '../a.csv' }],
  ['a file name with a drive', exportFileSchema, { ...file, suggestedName: 'C:\\a.csv' }],
  ['another file type', exportFileSchema, { ...file, suggestedName: 'a.exe' }],
  ['no input at all', signInSchema, undefined]
])('rejects %s', (_name, schema, input) => {
  expect(schema.safeParse(input).success).toBe(false)
})
