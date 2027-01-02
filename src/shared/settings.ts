/** What the user calls a subject and how it looks, by the name it has in TraiNex. */
export type SubjectLook = { name?: string; color?: number }
export type Subjects = Record<string, SubjectLook>

export type Theme = 'system' | 'light' | 'dark'

type Preference<T> = { initial: T; allows: (value: unknown) => boolean }

const yesNo = (initial: boolean): Preference<boolean> => ({
  initial,
  allows: (value) => typeof value === 'boolean'
})

const oneOf = <T extends string>(initial: T, ...others: T[]): Preference<T> => ({
  initial,
  allows: (value) => [initial, ...others].includes(value as T)
})

const PREFERENCES = {
  theme: oneOf<Theme>('system', 'light', 'dark'),
  animations: yesNo(true),
  showExams: yesNo(true),
  showTasks: yesNo(false),
  notifyTomorrow: yesNo(false),
  notifyLessons: yesNo(false),
  notifyChanges: yesNo(true),
  keepRunning: yesNo(false),
  troubleshooting: yesNo(false)
}

export type Preferences = {
  [Name in keyof typeof PREFERENCES]: (typeof PREFERENCES)[Name]['initial']
}

/** Takes over what is valid, everything else gets its initial value. */
export function readPreferences(saved: Record<string, unknown> = {}): Preferences {
  return Object.fromEntries(
    Object.entries(PREFERENCES).map(([name, { initial, allows }]) => [
      name,
      allows(saved[name]) ? saved[name] : initial
    ])
  ) as Preferences
}

export function arePreferences(value: unknown): value is Partial<Preferences> {
  if (typeof value !== 'object' || value === null) return false
  return Object.entries(value).every(
    ([name, wanted]) =>
      Object.hasOwn(PREFERENCES, name) &&
      PREFERENCES[name as keyof typeof PREFERENCES].allows(wanted)
  )
}
