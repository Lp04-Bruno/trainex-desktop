import { app, dialog, ipcMain, shell } from 'electron'
import fs from 'fs'
import { release } from 'os'
import { join } from 'path'
import { CONTACT, type Link, type SyncOutcome } from '../shared/api'
import { formatStamp } from '../shared/date'
import { REQUESTS, type Answer, type Input, type RequestName } from '../shared/requests'
import { inputOf } from './ipcInput'
import type { CalendarStore } from './plan/CalendarStore'
import type { PlanService, SyncResult } from './plan/PlanService'
import { exportText, type ScheduleService } from './plan/ScheduleService'
import type { TaskStore } from './plan/TaskStore'
import type { AccountService } from './settings/AccountService'
import type { SettingsService } from './settings/SettingsService'
import type { SyncLog } from './SyncLog'
import type { UpdateService } from './updates/UpdateService'
import type { Glance } from './window/Glance'
import type { MainWindow } from './window/MainWindow'

type Parts = {
  window: MainWindow
  glance: Glance
  settings: SettingsService
  account: AccountService
  plan: PlanService
  calendars: CalendarStore
  schedule: ScheduleService
  tasks: TaskStore
  updates: UpdateService
  log: SyncLog
}

type Answers = {
  [Name in RequestName]: (input: Input<Name>) => Answer<Name> | Promise<Answer<Name>>
}

const FOR_GLANCE: RequestName[] = ['getSettings', 'getSchedule', 'fitGlance', 'openApp']

export function answerRequests(parts: Parts): void {
  const { window, glance } = parts
  const answers = answersFrom(parts)
  const answer = <Name extends RequestName>(name: Name): void =>
    ipcMain.handle(name, async (event, raw: unknown) => {
      const { senderFrame } = event
      const mayAsk =
        window.shows(senderFrame) || (FOR_GLANCE.includes(name) && glance.shows(senderFrame))
      if (!mayAsk) throw new Error(`${name}: unknown sender`)
      const parsed = inputOf(name).safeParse(raw)
      if (parsed.success) return answers[name](parsed.data as Input<Name>)
      // Names the fields only, the values may contain a password
      const fields = parsed.error.issues.map((issue) => issue.path.join('.') || 'input').join(', ')
      throw new Error(`${name}: invalid ${fields}`)
    })
  for (const name of Object.keys(REQUESTS) as RequestName[]) answer(name)
}

function answersFrom(parts: Parts): Answers {
  const { window, glance, settings, account, plan, calendars, schedule, tasks, updates, log } =
    parts
  const withSchedule = (result: SyncResult): SyncOutcome =>
    result.ok ? { ok: true, schedule: schedule.current } : result

  return {
    getOpening: () => window.takeOpening(),
    pageDrawn: () => window.show(),
    fitGlance: (height) => glance.fit(height),
    openApp: (dayKey) => {
      window.bringToFront(dayKey ?? undefined)
      glance.close()
    },

    getSchedule: () => schedule.current,
    signIn: async (login) => withSchedule(await plan.signIn(login)),
    refresh: async () => withSchedule(await plan.refresh()),
    getSyncState: () => ({ busy: plan.isSyncing, problem: plan.problem }),
    deletePlan: () => {
      try {
        plan.delete()
        return schedule.current
      } catch {
        return null
      }
    },

    importCalendar: async () => {
      if (!window.current) return { ok: false, canceled: true }
      const { canceled, filePaths } = await dialog.showOpenDialog(window.current, {
        properties: ['openFile'],
        filters: [{ name: 'iCal', extensions: ['ics'] }]
      })
      if (canceled || !filePaths[0]) return { ok: false, canceled: true }
      const result = calendars.import(filePaths[0])
      return result.ok ? { ...result, schedule: schedule.current } : { ...result, canceled: false }
    },
    hideCalendar: ({ id, hidden }) => {
      calendars.hide(id, hidden)
      return schedule.current
    },
    removeCalendar: (id) => {
      calendars.remove(id)
      return schedule.current
    },
    exportSchedule: async (format) => {
      if (!window.current) return { ok: false, canceled: true }
      const { canceled, filePath } = await dialog.showSaveDialog(window.current, {
        defaultPath: join(
          app.getPath('downloads'),
          `trainex-termine-${formatStamp(new Date())}.${format}`
        ),
        filters: [{ name: format.toUpperCase(), extensions: [format] }]
      })
      if (canceled || !filePath) return { ok: false, canceled: true }
      fs.writeFileSync(filePath, exportText(schedule.events, format), 'utf-8')
      return { ok: true, path: filePath }
    },

    changeSubject: ({ subject, ...look }) => {
      settings.changeSubject(subject, look)
      return schedule.current
    },

    getTasks: () => tasks.current,
    addTask: (task) => tasks.add(task),
    tickTask: ({ id, done }) => tasks.tick(id, done),
    removeTask: (id) => tasks.remove(id),

    getSettings: () => settings.view(),
    changeSettings: (changes) => {
      settings.change(changes)
      if (changes.troubleshooting === false) log.deletePlan()
    },
    askToKeepRunning: async () => {
      if (!window.current) return false
      const { response } = await dialog.showMessageBox(window.current, {
        type: 'question',
        message: 'Auch bei geschlossenem Fenster benachrichtigen?',
        detail:
          'Die App läuft dann im Infobereich neben der Uhr weiter. ' +
          'Per Rechtsklick auf das Symbol kannst du sie beenden.',
        buttons: ['Ja', 'Nein'],
        defaultId: 0,
        cancelId: 1,
        noLink: true
      })
      if (response === 0) settings.change({ keepRunning: true })
      return response === 0
    },
    setStaySignedIn: (stay) => account.staySignedIn(stay),
    signOut: () => account.signOut(),

    getUpdate: () => updates.state,
    checkForUpdate: () => updates.check(true),
    loadUpdate: () => updates.load(),
    installUpdate: () => updates.install(),
    getNews: () => updates.takeNews(),

    getLicenses: async () =>
      JSON.parse(await fs.promises.readFile(join(__dirname, '../licenses.json'), 'utf-8')),
    openLink: (link) => shell.openExternal(addressOf(link)),
    showLog: () => {
      if (!fs.existsSync(log.path)) return false
      shell.showItemInFolder(log.path)
      return true
    },
    deleteAllData: async () => {
      if (!window.current) return false
      const { webContents } = window.current
      const { response } = await dialog.showMessageBox(window.current, {
        type: 'warning',
        message: 'Alle lokalen Daten löschen?',
        detail:
          'Der gespeicherte Stundenplan, importierte Kalender, deine Aufgaben, die Anmeldung, alle Einstellungen und das Log werden gelöscht. ' +
          'Exportierte Dateien bleiben erhalten. Dieser Vorgang kann nicht rückgängig gemacht werden.',
        buttons: ['Abbrechen', 'Löschen'],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      })
      if (response !== 1) return false

      account.signOut()
      settings.reset()
      plan.reset()
      calendars.delete()
      tasks.delete()

      await webContents.session.clearStorageData()
      await webContents.session.clearCache()
      setImmediate(() => webContents.reload())
      return true
    }
  }
}

function addressOf(link: Link): string {
  if (link === 'mail') return `mailto:${CONTACT}`
  const project = 'https://github.com/Lp04-Bruno/trainex-desktop'
  if (link === 'project') return project
  // Windows 11 still calls itself version 10
  const windows = Number(release().split('.')[2]) >= 22000 ? 'Windows 11' : 'Windows 10'
  const fields = { template: '1-fehler.yml', version: app.getVersion(), windows }
  return `${project}/issues/new?${new URLSearchParams(fields)}`
}
