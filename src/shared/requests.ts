import type {
  ExportFormat,
  ExportOutcome,
  HiddenCalendar,
  ImportOutcome,
  License,
  NewTask,
  Link,
  News,
  Opening,
  Schedule,
  SettingsView,
  SignIn,
  SyncOutcome,
  SyncProblem,
  SyncState,
  Task,
  UpdateState
} from './api'
import type { Preferences, SubjectLook } from './settings'

const request = <Input, Answer>(): { input: Input; answer: Answer } =>
  ({}) as { input: Input; answer: Answer }
const event = <Payload>(): { payload: Payload } => ({}) as { payload: Payload }

/** What the page can ask the main process for. Input is checked in main/ipcInput.ts. */
export const REQUESTS = {
  getOpening: request<void, Opening | null>(),
  pageDrawn: request<void, void>(),
  fitGlance: request<number, void>(),
  openApp: request<string | null, void>(),

  getSchedule: request<void, Schedule>(),
  signIn: request<SignIn, SyncOutcome>(),
  refresh: request<void, SyncOutcome>(),
  getSyncState: request<void, SyncState>(),
  deletePlan: request<void, Schedule | null>(),

  importCalendar: request<void, ImportOutcome>(),
  hideCalendar: request<HiddenCalendar, Schedule>(),
  removeCalendar: request<string, Schedule>(),
  exportSchedule: request<ExportFormat, ExportOutcome>(),

  changeSubject: request<{ subject: string } & SubjectLook, Schedule>(),

  getTasks: request<void, Task[]>(),
  addTask: request<NewTask, Task[]>(),
  tickTask: request<{ id: string; done: boolean }, Task[]>(),
  removeTask: request<string, Task[]>(),

  getSettings: request<void, SettingsView>(),
  changeSettings: request<Partial<Preferences>, void>(),
  askToKeepRunning: request<void, boolean>(),
  setStaySignedIn: request<boolean, void>(),
  signOut: request<void, void>(),

  getUpdate: request<void, UpdateState>(),
  checkForUpdate: request<void, void>(),
  loadUpdate: request<void, void>(),
  installUpdate: request<void, void>(),
  getNews: request<void, News[]>(),

  getLicenses: request<void, License[]>(),
  openLink: request<Link, void>(),
  showLog: request<void, boolean>(),
  deleteAllData: request<void, boolean>()
}

/** What the main process tells the page. */
export const EVENTS = {
  openDay: event<string>(),
  reload: event<void>(),
  refreshing: event<boolean>(),
  syncStatus: event<string>(),
  schedule: event<Schedule>(),
  syncProblem: event<SyncProblem | null>(),
  update: event<UpdateState>()
}

export type RequestName = keyof typeof REQUESTS
export type Input<Name extends RequestName> = (typeof REQUESTS)[Name]['input']
export type Answer<Name extends RequestName> = (typeof REQUESTS)[Name]['answer']

export type EventName = keyof typeof EVENTS
export type Payload<Name extends EventName> = (typeof EVENTS)[Name]['payload']

export type TrainexApi = {
  [Name in RequestName]: (input: Input<Name>) => Promise<Answer<Name>>
} & {
  on: { [Name in EventName]: (callback: (payload: Payload<Name>) => void) => () => void }
}

declare global {
  interface Window {
    api: TrainexApi
  }
}
