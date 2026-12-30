import type {
  ExportFile,
  ExportOutcome,
  HiddenCalendar,
  ImportedCalendar,
  ImportOutcome,
  License,
  News,
  SavedSchedule,
  SettingsView,
  SignIn,
  SyncOutcome,
  SyncProblem,
  SyncResultEvent,
  UpdateState
} from './api'
import type { Preferences } from './settings'

const request = <Input, Answer>(): { input: Input; answer: Answer } =>
  ({}) as { input: Input; answer: Answer }
const event = <Payload>(): { payload: Payload } => ({}) as { payload: Payload }

/** What the page can ask the main process for. Input is checked in main/ipcInput.ts. */
export const REQUESTS = {
  pageDrawn: request<void, void>(),

  getPlan: request<void, SavedSchedule | null>(),
  signIn: request<SignIn, SyncOutcome>(),
  refresh: request<void, SyncOutcome>(),
  getSyncProblem: request<void, SyncProblem | null>(),
  deletePlan: request<void, boolean>(),

  getCalendars: request<void, ImportedCalendar[]>(),
  importCalendar: request<void, ImportOutcome>(),
  hideCalendar: request<HiddenCalendar, ImportedCalendar[]>(),
  removeCalendar: request<string, ImportedCalendar[]>(),
  exportFile: request<ExportFile, ExportOutcome>(),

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
  showLog: request<void, boolean>(),
  deleteAllData: request<void, boolean>()
}

/** What the main process tells the page. */
export const EVENTS = {
  openDay: event<string>(),
  reload: event<void>(),
  refreshing: event<boolean>(),
  syncStatus: event<string>(),
  syncResult: event<SyncResultEvent>(),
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
