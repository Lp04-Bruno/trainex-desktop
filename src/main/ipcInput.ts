import { z } from 'zod'
import type { ExportFile, HiddenCalendar, SignIn, Theme } from '../shared/api'

export const signInSchema: z.ZodType<SignIn> = z.strictObject({
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
  stay: z.boolean()
})

export const hiddenCalendarSchema: z.ZodType<HiddenCalendar> = z.strictObject({
  id: z.string(),
  hidden: z.boolean()
})

export const themeSchema: z.ZodType<Theme> = z.enum(['system', 'light', 'dark'])

export const exportFileSchema: z.ZodType<ExportFile> = z.strictObject({
  format: z.enum(['json', 'csv']),
  // Joined with the downloads folder, so it must not be able to leave it
  suggestedName: z.string().regex(/^[\w-]{1,100}\.(json|csv)$/),
  content: z.string().max(20_000_000)
})
