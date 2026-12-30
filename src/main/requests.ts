import { app, dialog, ipcMain, shell } from 'electron'
import fs from 'fs'
import { join } from 'path'
import { REQUESTS, type Answer, type Input, type RequestName } from '../shared/requests'
import { inputOf } from './ipcInput'
import type { CalendarStore } from './plan/CalendarStore'
import type { PlanService } from './plan/PlanService'
import type { PlanStore } from './plan/PlanStore'
import type { AccountService } from './settings/AccountService'
import type { SettingsService } from './settings/SettingsService'
import type { SyncLog } from './SyncLog'
import type { UpdateService } from './updates/UpdateService'
import type { MainWindow } from './window/MainWindow'

type Parts = {
  window: MainWindow
  settings: SettingsService
  account: AccountService
  plan: PlanService
  planStore: PlanStore
  calendars: CalendarStore
  updates: UpdateService
  log: SyncLog
}

type Answers = {
  [Name in RequestName]: (input: Input<Name>) => Answer<Name> | Promise<Answer<Name>>
}

export function answerRequests(parts: Parts): void {
  const answers = answersFrom(parts)
  const answer = <Name extends RequestName>(name: Name): void =>
    ipcMain.handle(name, async (event, raw: unknown) => {
      if (!parts.window.shows(event.senderFrame)) throw new Error(`${name}: unknown sender`)
      const parsed = inputOf(name).safeParse(raw)
      if (parsed.success) return answers[name](parsed.data as Input<Name>)
      // Names the fields only, the values may contain a password
      const fields = parsed.error.issues.map((issue) => issue.path.join('.') || 'input').join(', ')
      throw new Error(`${name}: invalid ${fields}`)
    })
  for (const name of Object.keys(REQUESTS) as RequestName[]) answer(name)
}

function answersFrom(parts: Parts): Answers {
  const { window, settings, account, plan, planStore, calendars, updates, log } = parts
  return {
    pageDrawn: () => window.show(),

    getPlan: () => planStore.read(),
    signIn: (login) => plan.signIn(login),
    refresh: () => plan.refresh(),
    getSyncProblem: () => plan.problem,
    deletePlan: () => {
      try {
        plan.delete()
        return true
      } catch {
        return false
      }
    },

    getCalendars: () => calendars.read(),
    importCalendar: async () => {
      if (!window.current) return { ok: false, canceled: true }
      const { canceled, filePaths } = await dialog.showOpenDialog(window.current, {
        properties: ['openFile'],
        filters: [{ name: 'iCal', extensions: ['ics'] }]
      })
      if (canceled || !filePaths[0]) return { ok: false, canceled: true }
      return calendars.import(filePaths[0])
    },
    hideCalendar: ({ id, hidden }) => calendars.hide(id, hidden),
    removeCalendar: (id) => calendars.remove(id),
    exportFile: async (file) => {
      if (!window.current) return { ok: false, canceled: true }
      const { canceled, filePath } = await dialog.showSaveDialog(window.current, {
        defaultPath: join(app.getPath('downloads'), file.suggestedName),
        filters: [{ name: file.format.toUpperCase(), extensions: [file.format] }]
      })
      if (canceled || !filePath) return { ok: false, canceled: true }
      fs.writeFileSync(filePath, file.content, 'utf-8')
      return { ok: true, path: filePath }
    },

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
          'Der gespeicherte Stundenplan, importierte Kalender, die Anmeldung, alle Einstellungen und das Log werden gelöscht. ' +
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

      await webContents.session.clearStorageData()
      await webContents.session.clearCache()
      setImmediate(() => webContents.reload())
      return true
    }
  }
}
