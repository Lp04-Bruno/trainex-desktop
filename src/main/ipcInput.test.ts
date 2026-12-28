import { expect, it } from 'vitest'
import { exportFileSchema, settingsInputSchema, syncDateSchema, syncLoginSchema } from './ipcInput'

const date = { day: 21, month: 12, year: 2026 }
const file = { format: 'csv', suggestedName: 'trainex-events-20261221-0805.csv', content: 'a,b' }

it('accepts what the window sends', () => {
  expect(syncDateSchema.safeParse(date).success).toBe(true)
  expect(syncLoginSchema.safeParse({ ...date, username: 'u', password: 'p' }).success).toBe(true)
  expect(exportFileSchema.safeParse(file).success).toBe(true)
  // Saving without retyping the password sends it as undefined
  const settings = { username: '', savePassword: true, autoRefreshEnabled: false }
  expect(settingsInputSchema.safeParse({ ...settings, password: undefined }).success).toBe(true)
})

it.each([
  ['a month that does not exist', syncDateSchema, { ...date, month: 13 }],
  ['an emptied date field', syncDateSchema, { ...date, day: Number('') }],
  ['a login without password', syncLoginSchema, { ...date, username: 'u' }],
  ['a file name that leaves the folder', exportFileSchema, { ...file, suggestedName: '../a.csv' }],
  ['a file name with a drive', exportFileSchema, { ...file, suggestedName: 'C:\\a.csv' }],
  ['another file type', exportFileSchema, { ...file, suggestedName: 'a.exe' }],
  ['no input at all', settingsInputSchema, undefined]
])('rejects %s', (_name, schema, input) => {
  expect(schema.safeParse(input).success).toBe(false)
})
