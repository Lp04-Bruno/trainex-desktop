import { z } from 'zod'
import type { ExportFile, SignIn, SyncDate, Theme } from '../shared/api'

const date = {
  day: z.int().min(1).max(31),
  month: z.int().min(1).max(12),
  year: z.int().min(2000).max(2100)
}

export const syncDateSchema: z.ZodType<SyncDate> = z.strictObject(date)

export const signInSchema: z.ZodType<SignIn> = z.strictObject({
  ...date,
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
  stay: z.boolean()
})

export const themeSchema: z.ZodType<Theme> = z.enum(['system', 'light', 'dark'])

export const exportFileSchema: z.ZodType<ExportFile> = z.strictObject({
  format: z.enum(['json', 'csv']),
  // Joined with the downloads folder, so it must not be able to leave it
  suggestedName: z.string().regex(/^[\w-]{1,100}\.(json|csv)$/),
  content: z.string().max(20_000_000)
})
