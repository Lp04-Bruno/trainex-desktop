import { z } from 'zod'
import type { ExportFile, SettingsInput, SyncDate, SyncLogin, Theme } from '../shared/api'

const username = z.string().max(200)
const password = z.string().min(1).max(500)

const date = {
  day: z.int().min(1).max(31),
  month: z.int().min(1).max(12),
  year: z.int().min(2000).max(2100)
}

export const syncDateSchema: z.ZodType<SyncDate> = z.strictObject(date)

export const syncLoginSchema: z.ZodType<SyncLogin> = z.strictObject({
  ...date,
  username: username.min(1),
  password
})

export const settingsInputSchema: z.ZodType<SettingsInput> = z.strictObject({
  username,
  savePassword: z.boolean(),
  password: password.optional(),
  autoRefreshEnabled: z.boolean()
})

export const themeSchema: z.ZodType<Theme> = z.enum(['system', 'light', 'dark'])

export const exportFileSchema: z.ZodType<ExportFile> = z.strictObject({
  format: z.enum(['json', 'csv']),
  // Joined with the downloads folder, so it must not be able to leave it
  suggestedName: z.string().regex(/^[\w-]{1,100}\.(json|csv)$/),
  content: z.string().max(20_000_000)
})
