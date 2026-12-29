import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  nativeTheme,
  Notification,
  screen,
  shell,
  type MenuItemConstructorOptions
} from 'electron'
import { z } from 'zod'
import { basename, join } from 'path'
import fs from 'fs'
import { createHash } from 'crypto'
import { syncTrainexIcs } from './trainexSync'
import { createSyncLogger } from './syncLogger'
import { decodeIcsText } from './icsEncoding'
import { exportFileSchema, hiddenCalendarSchema, signInSchema, themeSchema } from './ipcInput'
import type {
  ExportOutcome,
  ImportedCalendar,
  ImportOutcome,
  SavedSchedule,
  SettingsView,
  SignIn,
  SyncLogin,
  SyncOutcome,
  SyncProblem,
  SyncResultEvent,
  SyncSource,
  UpdateState
} from '../shared/api'
import { dayKeyFromDate, dayKeyFromIso, formatSavedAt } from '../shared/date'
import { toLessons } from '../shared/lessons'
import { parseIcsToEvents } from '../shared/parseIcs'
import type { TrainexEvent } from '../shared/trainexEvent'
import { nextRefreshAt } from './autoRefresh'
import { noticeFor } from './changeNotice'
import {
  addCalendar,
  deleteCalendars,
  hideCalendar,
  readCalendars,
  removeCalendar
} from './calendars'
import { deletePlan, planSavedAt, readPlan, storePlan } from './savedPlan'
import { placeOnScreen } from './windowPlace'
import { inBerlinAutoWindow } from './berlinTime'
import {
  loadSettings,
  saveSettings,
  toPublicSettings,
  encryptPassword,
  decryptStoredPassword,
  deleteSettings,
  emptySettings,
  type AppSettings
} from './appSettings'
import { hasTray, removeTray, showTray } from './tray'
import { checkForUpdate, installUpdate, loadUpdate, updateState, watchUpdates } from './updates'

// A second start only brings the running window to the front, see 'second-instance'
const isFirstInstance = app.requestSingleInstanceLock()
if (!isFirstInstance) app.quit()

const chromiumCacheDir = join(app.getPath('userData'), 'chromium-cache')
fs.mkdirSync(chromiumCacheDir, { recursive: true })
app.commandLine.appendSwitch('disk-cache-dir', chromiumCacheDir)
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

if (process.platform === 'win32') {
  // Under its own id during development, so that Windows does not mix it up with the installed app
  app.setAppUserModelId(app.isPackaged ? 'com.lpreusker.trainexdesktop' : process.execPath)
}

let mainWindow: BrowserWindow | null = null
// The app is ending, so closing the window no longer just hides it
let quitting = false
// Closed by the user while the app goes on. Not the same as invisible, which a minimized one is too.
let windowClosed = false

let settings: AppSettings = emptySettings()
const REJECTED: SyncProblem = {
  reason: 'login',
  error: 'TraiNex hat das gespeicherte Passwort abgelehnt.'
}
// Counts up when all data is deleted, so that a sync still running does not bring it back
let dataGeneration = 0
let autoRefreshTimer: NodeJS.Timeout | null = null
let syncsRunning = 0
let nextAutoRefreshAtMs = 0
// Kept here as well as sent, since it can come up before the window listens
let syncProblem: SyncProblem | null = null
// What TraiNex accepted last, with the password encrypted. Only in memory, in case the user decides
// to stay logged in afterwards.
let acceptedLogin: { username: string; encryptedPassword: string } | null = null
// Referenced here, or a click on it would do nothing once it is garbage collected
let notice: Notification | null = null

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf-8').digest('hex')

/** Unpacked from the archive in the installed app, next to the sources during development. */
function appIcon(): string | undefined {
  const file = process.platform === 'win32' ? 'phwt_logo.ico' : 'phwt_logo.png'
  return [
    join(process.resourcesPath, 'app.asar.unpacked', 'resources', file),
    join(app.getAppPath(), 'resources', file),
    join(process.cwd(), 'resources', file)
  ].find((path) => fs.existsSync(path))
}

/** The first check follows at once, at the start of the app also at night. */
function startOrStopAutoRefresh(atStart = false): void {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer)
    autoRefreshTimer = null
  }

  if (!settings.autoRefreshEnabled) return
  if (!settings.encryptedPasswordBase64) return

  autoRefreshTimer = setInterval(() => void refreshIfDue(), 60 * 1000)
  void refreshIfDue(atStart)
}

async function refreshIfDue(atAnyTime = false): Promise<void> {
  if (syncsRunning > 0 || Date.now() < nextAutoRefreshAtMs) return
  if (!settings.autoRefreshEnabled) return
  if (!settings.encryptedPasswordBase64 || settings.loginRejected) return

  if (!atAnyTime && !inBerlinAutoWindow(new Date())) return

  const username = settings.username
  if (!username) return

  mainWindow?.webContents.send('refreshing', true)
  try {
    const password = await decryptStoredPassword(settings.encryptedPasswordBase64).catch(() => null)
    if (password === null) return

    await runSyncWithCredentials({ username, password }, 'auto')
  } finally {
    mainWindow?.webContents.send('refreshing', false)
  }
}

/** A message from Windows. A click on it opens the window. */
function notify(text: { title: string; body: string }, dayKey?: string): void {
  if (settings.notifyChanges === false || !Notification.isSupported()) return
  notice = new Notification(text)
  notice.on('click', () => {
    bringToFront()
    if (dayKey) mainWindow?.webContents.send('open-day', dayKey)
  })
  notice.show()
}

/** One message for all changes. A click leads to the first of them. */
function announce(news: TrainexEvent[]): void {
  if (news.length === 0) return
  const lessons = toLessons(news)
  notify(noticeFor(lessons), dayKeyFromIso(lessons[0].start))
}

function setSyncProblem(problem: SyncProblem | null): void {
  syncProblem = problem
  mainWindow?.webContents.send('sync-problem', problem)
}

/** Remembers whether the saved login works. What the user typed in by hand says nothing about it. */
function setLoginRejected(rejected: boolean): void {
  if (Boolean(settings.loginRejected) === rejected) return
  settings = { ...settings, loginRejected: rejected }
  saveSettings(settings)
  // Nobody sees the notice in a closed or minimized window, and there will be no more messages about changes
  if (rejected && !mainWindow?.isVisible()) {
    notify({
      title: 'Stundenplan wird nicht mehr aktualisiert',
      body: 'TraiNex hat das gespeicherte Passwort abgelehnt. Bitte gib das neue ein.'
    })
  }
}

/** encryptedPassword: kept for the next times if the login works */
async function runSyncWithCredentials(
  args: SyncLogin,
  source: SyncSource,
  encryptedPassword?: string
): Promise<SyncOutcome> {
  syncsRunning++
  try {
    return await syncAndStore(args, source, encryptedPassword)
  } finally {
    syncsRunning--
  }
}

/** What was just accepted by TraiNex. Without a password only the name, to fill it in next time. */
function rememberLogin(username: string, encryptedPassword?: string): void {
  const hadPassword = Boolean(settings.encryptedPasswordBase64)
  if (encryptedPassword) {
    settings = {
      ...settings,
      username,
      encryptedPasswordBase64: encryptedPassword,
      loginRejected: false,
      // Part of staying logged in, but a new password does not switch it on again
      autoRefreshEnabled: hadPassword ? settings.autoRefreshEnabled : true
    }
  } else if (!hadPassword) {
    settings = { ...settings, username }
  }
  saveSettings(settings)
}

function forgetPassword(): void {
  settings = {
    ...settings,
    encryptedPasswordBase64: undefined,
    loginRejected: false,
    autoRefreshEnabled: false,
    keepRunning: false
  }
  saveSettings(settings)
  startOrStopAutoRefresh()
  showOrRemoveTray()
  // It was about the login that is gone now
  setSyncProblem(null)
}

async function syncAndStore(
  args: SyncLogin,
  source: SyncSource,
  encryptedPassword?: string
): Promise<SyncOutcome> {
  const generation = dataGeneration
  const { log } = createSyncLogger(app.getPath('userData'))
  log('sync:start', { source })

  const sendStatus = (text: string): void => {
    mainWindow?.webContents.send('sync-status', { text })
  }

  const sendResult = (payload: SyncResultEvent): void => {
    mainWindow?.webContents.send('sync-result', payload)
  }

  if (source === 'auto') {
    sendStatus('Stundenplan wird automatisch aktualisiert…')
  } else {
    sendStatus('Sync läuft…')
  }

  const res = await syncTrainexIcs({
    username: args.username,
    password: args.password,
    log,
    status: sendStatus,
    baseUrl: app.isPackaged ? undefined : process.env.TRAINEX_BASE_URL
  })

  if (generation !== dataGeneration) {
    deleteScheduleFiles()
    return { ok: false, error: 'Abgebrochen, weil alle Daten gelöscht wurden.' }
  }

  if (!res.ok) {
    log('sync:fail', { error: res.error, reason: res.reason, hint: res.hint })
    if (source !== 'manual') {
      setLoginRejected(res.reason === 'login')
      setSyncProblem({ reason: res.reason, error: res.error })
      nextAutoRefreshAtMs = nextRefreshAt(Date.now(), res.reason)
    }
    sendResult({ ...res, source })
    return res
  }

  if (source === 'manual') rememberLogin(args.username, encryptedPassword)
  else setLoginRejected(false)
  // A login typed in by hand does not repair a saved one that was refused
  if (!settings.loginRejected) setSyncProblem(null)
  nextAutoRefreshAtMs = nextRefreshAt(Date.now(), null)
  if (encryptedPassword) startOrStopAutoRefresh()

  const decoded = res.icsText

  if (settings.troubleshooting) {
    fs.writeFileSync(getDebugCopyPath(), decoded, 'utf-8')
    log('sync:wrote-debug-ics')
  }

  const { changed, earlier, news } = storePlan(getCacheDir(), decoded, sha256(args.username))
  log('sync:ok', {
    decodedChars: decoded.length,
    changed: changed.length,
    news: news.length,
    earlier: earlier.length
  })
  sendStatus(source === 'auto' ? 'Stundenplan automatisch aktualisiert.' : 'Sync abgeschlossen.')
  const schedule = { icsText: decoded, changed, earlier }
  sendResult({ ok: true, source, ...schedule })
  announce(news)

  return { ok: true, ...schedule }
}

/** The window only ever shows the app: no links, no pop-ups, no files dropped onto it. */
function keepOnOwnPage(contents: Electron.WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    // The dev server reloads the page it already shows
    if (event.url !== contents.getURL()) event.preventDefault()
  })
}

/** The window buttons in the colours of the page, --surface and --text. */
function windowButtons(): Electron.TitleBarOverlayOptions {
  const [color, symbolColor] = nativeTheme.shouldUseDarkColors
    ? ['#172534', '#e8edf2']
    : ['#f3f5f7', '#18222c']
  // One less than the bar of the page, whose bottom line goes on below the buttons
  return { color, symbolColor, height: 47 }
}

function createWindow(): void {
  const iconPath = appIcon()
  const screens = screen.getAllDisplays().map((display) => display.workArea)
  const window = new BrowserWindow({
    width: 1100,
    height: 720,
    ...(settings.window && placeOnScreen(settings.window, screens)),
    // Shown once the page has drawn the saved schedule
    show: false,
    // Below that the title bar has no room for its buttons
    minWidth: 640,
    minHeight: 400,
    titleBarStyle: 'hidden',
    titleBarOverlay: windowButtons(),
    // The --page colour, seen until the page is drawn
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1a26' : '#ffffff',
    ...(process.platform !== 'darwin'
      ? {
          autoHideMenuBar: true
        }
      : {}),
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js')
    }
  })

  mainWindow = window
  // Should the page fail, an empty window is still better than an app that cannot be seen
  const fallback = setTimeout(() => showWindow(window), 5000)
  window.once('show', () => {
    clearTimeout(fallback)
    // Only now, so that it does not slow down the start and the page sees it
    // The clock may have been set back since the schedule was saved
    const savedAt = Math.min(planSavedAt(getCacheDir()) ?? 0, Date.now())
    nextAutoRefreshAtMs = nextRefreshAt(savedAt, null)
    startOrStopAutoRefresh(true)
    watchUpdates(
      (update) => mainWindow?.webContents.send('update', update),
      (message, data) => createSyncLogger(app.getPath('userData')).log(message, data)
    )
  })
  // The second one instead of the first when Windows shuts down
  window.on('close', (event) => {
    rememberPlace(window)
    if (quitting || !hasTray()) return
    event.preventDefault()
    windowClosed = true
    window.hide()
  })
  window.on('session-end', () => rememberPlace(window))
  window.on('closed', () => {
    mainWindow = null
    // A sync may still be using its hidden window, which would keep the app running
    app.quit()
  })
  keepOnOwnPage(window.webContents)

  if (process.platform !== 'darwin') {
    window.setAutoHideMenuBar(true)
    window.setMenuBarVisibility(false)
    window.removeMenu()
  }

  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function showWindow(window: BrowserWindow): void {
  if (window.isDestroyed() || window.isVisible()) return
  if (settings.window?.maximized) window.maximize()
  window.show()
}

function rememberPlace(window: BrowserWindow): void {
  const place = { ...window.getNormalBounds(), maximized: window.isMaximized() }
  settings = { ...settings, window: place }
  saveSettings(settings)
}

function bringToFront(): void {
  if (!mainWindow) return
  // Opens like at a new start
  if (windowClosed) {
    windowClosed = false
    mainWindow.webContents.send('open-day', dayKeyFromDate(new Date()))
    void refreshIfDue(true)
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function showOrRemoveTray(): void {
  const wanted = settings.keepRunning && settings.encryptedPasswordBase64
  const icon = wanted && appIcon()
  if (icon) showTray(icon, bringToFront, trayMenu)
  else removeTray()
}

function trayMenu(): MenuItemConstructorOptions[] {
  const savedAt = planSavedAt(getCacheDir())
  const age = savedAt ? `Stand: ${formatSavedAt(savedAt, new Date())}` : 'Kein Stundenplan'
  const running = syncsRunning > 0
  return [
    { label: syncProblem?.error ?? age, enabled: false },
    { type: 'separator' },
    { label: 'Öffnen', click: bringToFront },
    {
      label: running ? 'Wird aktualisiert…' : 'Aktualisieren',
      // A refused password is not tried again
      enabled: !running && !settings.loginRejected,
      // Like the button in the window, with the same waiting time
      click: () => mainWindow?.webContents.send('reload')
    },
    { label: 'Beenden', click: () => app.quit() }
  ]
}

app.on('second-instance', bringToFront)
app.on('before-quit', () => {
  quitting = true
})

app.whenReady().then(() => {
  if (!isFirstInstance) return
  // Up to 0.1.4 the sync kept a browser profile of its own there
  fs.rm(join(app.getPath('userData'), 'playwright'), { recursive: true, force: true }, () => {})
  settings = loadSettings()
  nativeTheme.themeSource = settings.theme ?? 'system'
  if (settings.loginRejected) setSyncProblem(REJECTED)
  // Up to 0.1.4 every sync left this copy behind
  if (!settings.troubleshooting) fs.rmSync(getDebugCopyPath(), { force: true })
  createWindow()
  showOrRemoveTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Also when Windows changes its theme and the app follows it
nativeTheme.on('updated', () => {
  if (process.platform !== 'darwin') mainWindow?.setTitleBarOverlay(windowButtons())
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

const noInput = z.undefined()

/**
 * Answers a request only if it comes from the page in the app's own window and its input is valid.
 * Without an answer for invalid input the request fails.
 */
function handle<In, Out>(
  channel: string,
  input: z.ZodType<In>,
  answer: (input: In) => Promise<Out>,
  answerIfInvalid?: Out
): void {
  ipcMain.handle(channel, async (event, raw: unknown): Promise<Out> => {
    if (!mainWindow || event.senderFrame !== mainWindow.webContents.mainFrame) {
      throw new Error(`${channel}: unknown sender`)
    }
    const parsed = input.safeParse(raw)
    if (parsed.success) return answer(parsed.data)
    if (answerIfInvalid !== undefined) return answerIfInvalid
    // Names the fields only, the values may contain a password
    const fields = parsed.error.issues.map((issue) => issue.path.join('.') || 'input').join(', ')
    throw new Error(`${channel}: invalid ${fields}`)
  })
}

handle('page-drawn', noInput, async (): Promise<void> => {
  if (mainWindow) showWindow(mainWindow)
})

handle('load-last-ics', noInput, async (): Promise<SavedSchedule | null> => readPlan(getCacheDir()))

handle('calendars:load', noInput, async (): Promise<ImportedCalendar[]> =>
  readCalendars(getCacheDir())
)

handle('calendars:import', noInput, async (): Promise<ImportOutcome> => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'iCal', extensions: ['ics'] }]
  })
  const file = result.filePaths[0]
  if (result.canceled || !file) return { ok: false, canceled: true }

  try {
    const icsText = decodeIcsText(fs.readFileSync(file))
    if (parseIcsToEvents(icsText).length === 0) {
      return { ok: false, canceled: false, error: 'Die Datei enthält keine Termine.' }
    }
    const calendars = addCalendar(getCacheDir(), basename(file).replace(/\.ics$/i, ''), icsText)
    return { ok: true, id: calendars[calendars.length - 1].id, calendars }
  } catch {
    return { ok: false, canceled: false, error: 'Die Datei konnte nicht gelesen werden.' }
  }
})

handle('calendars:hide', hiddenCalendarSchema, async ({ id, hidden }) =>
  hideCalendar(getCacheDir(), id, hidden)
)

handle('calendars:remove', z.string(), async (id) => removeCalendar(getCacheDir(), id))

handle('clear-cache', noInput, async (): Promise<boolean> => {
  try {
    deleteScheduleFiles()
    return true
  } catch {
    return false
  }
})

handle('clear-all-data', noInput, async (): Promise<boolean> => {
  if (!mainWindow) return false
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    message: 'Alle lokalen Daten löschen?',
    detail:
      'Gelöscht werden der gespeicherte Stundenplan, importierte Kalender, die Anmeldung, alle Einstellungen und das Log. ' +
      'Exportierte Dateien bleiben erhalten. Das lässt sich nicht rückgängig machen.',
    buttons: ['Abbrechen', 'Löschen'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  })
  if (response !== 1) return false

  dataGeneration++
  settings = emptySettings()
  acceptedLogin = null
  nativeTheme.themeSource = 'system'
  startOrStopAutoRefresh()
  showOrRemoveTray()
  nextAutoRefreshAtMs = 0
  setSyncProblem(null)
  deleteSettings()
  deleteScheduleFiles()
  deleteCalendars(getCacheDir())

  const contents = mainWindow.webContents
  await contents.session.clearStorageData()
  await contents.session.clearCache()
  // After the answer has reached the page: start over like a new installation
  setImmediate(() => contents.reload())
  return true
})

handle('theme:set', themeSchema, async (theme): Promise<void> => {
  settings = { ...settings, theme }
  saveSettings(settings)
  // Reaches the page as prefers-color-scheme and also covers title bar and dialogs
  nativeTheme.themeSource = theme
})

handle('animations:set', z.boolean(), async (animations): Promise<void> => {
  settings = { ...settings, animations }
  saveSettings(settings)
})

handle('notify-changes:set', z.boolean(), async (notifyChanges): Promise<void> => {
  settings = { ...settings, notifyChanges }
  saveSettings(settings)
})

function setKeepRunning(enabled: boolean): void {
  settings = { ...settings, keepRunning: enabled && Boolean(settings.encryptedPasswordBase64) }
  saveSettings(settings)
  showOrRemoveTray()
}

handle('keep-running:set', z.boolean(), async (enabled): Promise<void> => setKeepRunning(enabled))

handle('keep-running:ask', noInput, async (): Promise<boolean> => {
  if (!mainWindow) return false
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    message: 'Auch bei geschlossenem Fenster melden?',
    detail:
      'Die App läuft dann nach dem Schließen im Infobereich neben der Uhr weiter. ' +
      'Beenden kannst du sie dort mit der rechten Maustaste.',
    buttons: ['Weiterlaufen lassen', 'Nein'],
    defaultId: 0,
    cancelId: 1,
    noLink: true
  })
  if (response === 0) setKeepRunning(true)
  return response === 0
})

handle('troubleshooting:set', z.boolean(), async (enabled): Promise<void> => {
  settings = { ...settings, troubleshooting: enabled }
  saveSettings(settings)
  if (!enabled) fs.rmSync(getDebugCopyPath(), { force: true })
})

handle(
  'export-file',
  exportFileSchema,
  async ({ format, suggestedName, content }): Promise<ExportOutcome> => {
    const result = await dialog.showSaveDialog({
      defaultPath: join(app.getPath('downloads'), suggestedName),
      filters: [{ name: format.toUpperCase(), extensions: [format] }]
    })

    if (result.canceled || !result.filePath) return { ok: false, canceled: true }

    fs.writeFileSync(result.filePath, content, 'utf-8')
    return { ok: true, path: result.filePath }
  }
)

handle<SignIn, SyncOutcome>(
  'sync-trainex-ics',
  signInSchema,
  async ({ stay, ...login }) => {
    const { username, password } = login
    const encryptedPassword = await encryptPassword(password).catch(() => undefined)
    if (stay && !encryptedPassword) {
      return { ok: false, error: 'Das Passwort lässt sich auf diesem PC nicht verschlüsseln.' }
    }
    const res = await runSyncWithCredentials(login, 'manual', stay ? encryptedPassword : undefined)
    if (res.ok && encryptedPassword) acceptedLogin = { username, encryptedPassword }
    return res
  },
  { ok: false, error: 'Bitte Benutzername und Passwort prüfen.' }
)

handle('sync-trainex-ics-saved', noInput, async (): Promise<SyncOutcome> => {
  if (!settings.username || !settings.encryptedPasswordBase64) {
    return { ok: false, error: 'Keine gespeicherten Login-Daten gefunden.' }
  }

  let password: string
  try {
    password = await decryptStoredPassword(settings.encryptedPasswordBase64)
  } catch {
    return { ok: false, error: 'Gespeichertes Passwort konnte nicht entschlüsselt werden.' }
  }

  return runSyncWithCredentials({ username: settings.username, password }, 'saved')
})

handle('sync-problem:get', noInput, async (): Promise<SyncProblem | null> => syncProblem)

handle('update:get', noInput, async (): Promise<UpdateState> => updateState())
handle('update:check', noInput, () => checkForUpdate(true))
handle('update:load', noInput, loadUpdate)
handle('update:install', noInput, async (): Promise<void> => installUpdate())

handle('show-log', noInput, async (): Promise<boolean> => {
  const log = getLogPath()
  if (!fs.existsSync(log)) return false
  shell.showItemInFolder(log)
  return true
})

handle('settings:get', noInput, (): Promise<SettingsView> => toPublicSettings(settings))

handle('sign-out', noInput, async (): Promise<void> => {
  acceptedLogin = null
  forgetPassword()
})

handle('stay-signed-in:set', z.boolean(), async (stay): Promise<void> => {
  if (!stay) return forgetPassword()
  if (!acceptedLogin) return
  rememberLogin(acceptedLogin.username, acceptedLogin.encryptedPassword)
  startOrStopAutoRefresh()
})

handle('auto-refresh:set', z.boolean(), async (enabled): Promise<void> => {
  settings = {
    ...settings,
    autoRefreshEnabled: enabled && Boolean(settings.encryptedPasswordBase64)
  }
  saveSettings(settings)
  startOrStopAutoRefresh()
})

function getCacheDir(): string {
  return join(app.getPath('userData'), 'cache')
}

function getDebugCopyPath(): string {
  return join(app.getPath('userData'), 'logs', 'last-sync.ics')
}

function getLogPath(): string {
  return join(app.getPath('userData'), 'logs', 'trainex-sync.log')
}

function deleteScheduleFiles(): void {
  deletePlan(getCacheDir())
  for (const file of [getDebugCopyPath(), getLogPath()]) fs.rmSync(file, { force: true })
}
