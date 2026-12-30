import { app, dialog, ipcMain, shell } from 'electron'
import fs from 'fs'
import { join } from 'path'
import { z } from 'zod'
import type { ExportOutcome, ImportOutcome, License, SignIn, SyncOutcome } from '../shared/api'
import { exportFileSchema, hiddenCalendarSchema, signInSchema, themeSchema } from './ipcInput'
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

const noInput = z.undefined()

export function answerRequests(parts: Parts): void {
  const { window, settings, account, plan, planStore, calendars, updates, log } = parts

  function handle<In, Out>(
    channel: string,
    input: z.ZodType<In>,
    answer: (input: In) => Out | Promise<Out>,
    answerIfInvalid?: Out
  ): void {
    ipcMain.handle(channel, async (event, raw: unknown): Promise<Out> => {
      if (!window.shows(event.senderFrame)) throw new Error(`${channel}: unknown sender`)
      const parsed = input.safeParse(raw)
      if (parsed.success) return answer(parsed.data)
      if (answerIfInvalid !== undefined) return answerIfInvalid
      // Names the fields only, the values may contain a password
      const fields = parsed.error.issues.map((issue) => issue.path.join('.') || 'input').join(', ')
      throw new Error(`${channel}: invalid ${fields}`)
    })
  }

  handle('page-drawn', noInput, () => window.show())

  handle('load-last-ics', noInput, () => planStore.read())
  handle<SignIn, SyncOutcome>('sync-trainex-ics', signInSchema, (login) => plan.signIn(login), {
    ok: false,
    error: 'Bitte prüfe Benutzername und Passwort.'
  })
  handle('sync-trainex-ics-saved', noInput, () => plan.refresh())
  handle('sync-problem:get', noInput, () => plan.problem)
  handle('clear-cache', noInput, () => {
    try {
      plan.delete()
      return true
    } catch {
      return false
    }
  })

  handle('calendars:load', noInput, () => calendars.read())
  handle('calendars:import', noInput, async (): Promise<ImportOutcome> => {
    if (!window.current) return { ok: false, canceled: true }
    const { canceled, filePaths } = await dialog.showOpenDialog(window.current, {
      properties: ['openFile'],
      filters: [{ name: 'iCal', extensions: ['ics'] }]
    })
    if (canceled || !filePaths[0]) return { ok: false, canceled: true }
    return calendars.import(filePaths[0])
  })
  handle('calendars:hide', hiddenCalendarSchema, ({ id, hidden }) => calendars.hide(id, hidden))
  handle('calendars:remove', z.string(), (id) => calendars.remove(id))

  handle('settings:get', noInput, () => settings.view())
  handle('theme:set', themeSchema, (theme) => settings.change({ theme }))
  handle('animations:set', z.boolean(), (animations) => settings.change({ animations }))
  handle('notify-changes:set', z.boolean(), (notifyChanges) => settings.change({ notifyChanges }))
  handle('troubleshooting:set', z.boolean(), (troubleshooting) => {
    settings.change({ troubleshooting })
    if (!troubleshooting) log.deletePlan()
  })

  const setKeepRunning = (enabled: boolean): void =>
    settings.change({ keepRunning: enabled && account.hasPassword })
  handle('keep-running:set', z.boolean(), setKeepRunning)
  handle('keep-running:ask', noInput, async (): Promise<boolean> => {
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
    if (response === 0) setKeepRunning(true)
    return response === 0
  })

  handle('stay-signed-in:set', z.boolean(), (stay) => account.staySignedIn(stay))
  handle('sign-out', noInput, () => account.signOut())

  handle('update:get', noInput, () => updates.state)
  handle('update:check', noInput, () => updates.check(true))
  handle('update:load', noInput, () => updates.load())
  handle('update:install', noInput, () => updates.install())
  handle('news:get', noInput, () => updates.takeNews())

  handle('export-file', exportFileSchema, async (file): Promise<ExportOutcome> => {
    if (!window.current) return { ok: false, canceled: true }
    const { canceled, filePath } = await dialog.showSaveDialog(window.current, {
      defaultPath: join(app.getPath('downloads'), file.suggestedName),
      filters: [{ name: file.format.toUpperCase(), extensions: [file.format] }]
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    fs.writeFileSync(filePath, file.content, 'utf-8')
    return { ok: true, path: filePath }
  })

  handle('show-log', noInput, () => {
    if (!fs.existsSync(log.path)) return false
    shell.showItemInFolder(log.path)
    return true
  })

  handle('licenses:get', noInput, async (): Promise<License[]> =>
    JSON.parse(await fs.promises.readFile(join(__dirname, '../licenses.json'), 'utf-8'))
  )

  handle('clear-all-data', noInput, async (): Promise<boolean> => {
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
  })
}
