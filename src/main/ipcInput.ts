import { z } from 'zod'
import type { Input, RequestName } from '../shared/requests'
import { arePreferences, type Preferences } from '../shared/settings'

type Inputs = {
  [Name in RequestName as Input<Name> extends void ? never : Name]: z.ZodType<Input<Name>>
}

export const inputs: Inputs = {
  signIn: z.strictObject({
    username: z.string().min(1).max(200),
    password: z.string().min(1).max(500),
    stay: z.boolean()
  }),
  hideCalendar: z.strictObject({ id: z.string(), hidden: z.boolean() }),
  removeCalendar: z.string(),
  exportFile: z.strictObject({
    format: z.enum(['json', 'csv']),
    // Joined with the downloads folder, so it must not be able to leave it
    suggestedName: z.string().regex(/^[\w-]{1,100}\.(json|csv)$/),
    content: z.string().max(20_000_000)
  }),
  changeSettings: z.custom<Partial<Preferences>>(arePreferences),
  setStaySignedIn: z.boolean()
}

export const inputOf = (name: RequestName): z.ZodType =>
  name in inputs ? inputs[name as keyof Inputs] : z.undefined()
