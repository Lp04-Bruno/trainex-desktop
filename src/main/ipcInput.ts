import { z } from 'zod'
import type { Input, RequestName } from '../shared/requests'
import { subjectLook } from './settings/SettingsStore'
import { arePreferences, type Preferences } from '../shared/settings'

type Inputs = {
  [Name in RequestName as Input<Name> extends void ? never : Name]: z.ZodType<Input<Name>>
}

export const inputs: Inputs = {
  fitGlance: z.int().positive(),
  openApp: z.iso.date().nullable(),
  signIn: z.strictObject({
    username: z.string().min(1).max(200),
    password: z.string().min(1).max(500),
    stay: z.boolean()
  }),
  hideCalendar: z.strictObject({ id: z.string(), hidden: z.boolean() }),
  removeCalendar: z.string(),
  exportSchedule: z.enum(['json', 'csv']),
  changeSubject: z.strictObject({ subject: z.string(), ...subjectLook }),
  addTask: z.strictObject({
    subject: z.string(),
    text: z.string().min(1).max(500),
    from: z.iso.date()
  }),
  tickTask: z.strictObject({ id: z.string(), done: z.boolean() }),
  removeTask: z.string(),
  changeSettings: z.custom<Partial<Preferences>>(arePreferences),
  setStaySignedIn: z.boolean(),
  openLink: z.enum(['project', 'report', 'mail'])
}

export const inputOf = (name: RequestName): z.ZodType =>
  name in inputs ? inputs[name as keyof Inputs] : z.undefined()
