import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { z } from 'zod'
import { join } from 'path'
import fs from 'fs'
import { createHash } from 'crypto'
import { syncTrainexIcs } from './trainexSync'
import { createSyncLogger } from './syncLogger'
import { decodeIcsText } from './icsEncoding'
import { exportFileSchema, settingsInputSchema, syncDateSchema, syncLoginSchema } from './ipcInput'
import type {
  ExportOutcome,
  SavedSchedule,
  SettingsOutcome,
  SettingsView,
  SyncLogin,
  SyncOutcome,
  SyncResultEvent,
  SyncSource
} from '../shared/api'
import { berlinNowParts, inBerlinAutoWindow } from './berlinTime'
import {
  loadSettings,
  saveSettings,
  toPublicSettings,
  canUseEncryption,
  encryptAndStorePassword,
  decryptStoredPassword,
  clearSavedPassword,
  setAutoRefreshEnabled,
  setUsername,
  type AppSettings
} from './appSettings'

// A second start only brings the running window to the front, see 'second-instance'
const isFirstInstance = app.requestSingleInstanceLock()
if (!isFirstInstance) app.quit()

const chromiumCacheDir = join(app.getPath('userData'), 'chromium-cache')
fs.mkdirSync(chromiumCacheDir, { recursive: true })
app.commandLine.appendSwitch('disk-cache-dir', chromiumCacheDir)
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

function configurePlaywrightBrowsersPath(): void {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return

  if (app.isPackaged) {
    const bundled = join(process.resourcesPath, 'playwright-browsers')
    if (fs.existsSync(bundled)) {
      process.env.PLAYWRIGHT_BROWSERS_PATH = bundled
      return
    }
  }

  process.env.PLAYWRIGHT_BROWSERS_PATH = '0'
}

configurePlaywrightBrowsersPath()

if (process.platform === 'win32') {
  app.setAppUserModelId('com.lpreusker.trainexdesktop')
}

let mainWindow: BrowserWindow | null = null

let settings: AppSettings = { version: 1, username: '', autoRefreshEnabled: false }
let autoRefreshTimer: NodeJS.Timeout | null = null
let autoRefreshRunning = false
let lastAutoRefreshAtMs = 0
let lastVerifiedCredentialsHash: string | null = null

function credentialsHash(username: string, password: string): string {
  return createHash('sha256').update(`${username}\n${password}`, 'utf-8').digest('hex')
}

function resolveWindowIconPath(): string | undefined {
  const iconFile = process.platform === 'win32' ? 'phwt_logo.ico' : 'phwt_logo.png'
  const candidates = [
    join(process.cwd(), 'resources', iconFile),
    join(process.cwd(), 'resources', 'phwt_logo.png'),

    join(app.getAppPath(), 'resources', iconFile),
    join(app.getAppPath(), 'resources', 'phwt_logo.png'),
    join(process.resourcesPath, iconFile),
    join(process.resourcesPath, 'phwt_logo.png'),
    join(process.resourcesPath, 'app.asar.unpacked', 'resources', iconFile),
    join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'phwt_logo.png')
  ]
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p
    } catch {
      /* ignore */
    }
  }
  return undefined
}

function startOrStopAutoRefresh(): void {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer)
    autoRefreshTimer = null
  }

  if (!settings.autoRefreshEnabled) return
  if (!settings.encryptedPasswordBase64) return

  autoRefreshTimer = setInterval(
    () => {
      void runAutoRefreshTick()
    },
    5 * 60 * 1000
  )
  void runAutoRefreshTick()
}

async function runAutoRefreshTick(): Promise<void> {
  if (autoRefreshRunning) return
  if (!settings.autoRefreshEnabled) return
  if (!settings.encryptedPasswordBase64) return

  const now = new Date()
  if (!inBerlinAutoWindow(now)) return
  if (Date.now() - lastAutoRefreshAtMs < 2 * 60 * 60 * 1000) return

  const username = settings.username
  if (!username) return

  const { year, month, day } = berlinNowParts(now)
  autoRefreshRunning = true
  try {
    const password = await decryptStoredPassword(settings.encryptedPasswordBase64).catch(() => null)
    if (password === null) return

    await runSyncWithCredentials(
      {
        username,
        password,
        year,
        month,
        day
      },
      'auto'
    )
    lastAutoRefreshAtMs = Date.now()
  } finally {
    autoRefreshRunning = false
  }
}

async function runSyncWithCredentials(args: SyncLogin, source: SyncSource): Promise<SyncOutcome> {
  const { log, logPath } = createSyncLogger(app.getPath('userData'))
  log('sync:start', { month: args.month, year: args.year, day: args.day, source })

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

  const profileDir = join(app.getPath('userData'), 'playwright', 'profile')
  const cacheDir = join(app.getPath('userData'), 'playwright', 'cache')
  fs.mkdirSync(profileDir, { recursive: true })
  fs.mkdirSync(cacheDir, { recursive: true })

  const res = await syncTrainexIcs({
    username: args.username,
    password: args.password,
    year: args.year,
    month: args.month,
    day: args.day,
    log,
    profileDir,
    cacheDir,
    status: sendStatus
  })

  if (!res.ok) {
    log('sync:fail', { error: res.error, hasHint: Boolean(res.hint) })
    const hint = res.hint ? `${res.hint} | Log: ${logPath}` : `Log: ${logPath}`
    sendStatus(`Sync fehlgeschlagen. Log: ${logPath}`)
    const out = { ...res, hint }
    sendResult({ ok: false, source, error: out.error, hint: out.hint })
    return out
  }

  const buffer = Buffer.from(res.icsBytesBase64, 'base64')
  const decoded = decodeIcsText(buffer)

  try {
    const debugIcsPath = join(app.getPath('userData'), 'logs', 'last-sync.ics')
    fs.mkdirSync(join(app.getPath('userData'), 'logs'), { recursive: true })
    fs.writeFileSync(debugIcsPath, decoded, 'utf-8')
    log('sync:wrote-debug-ics', { path: debugIcsPath, decodedChars: decoded.length })
  } catch {
    /* ignore */
  }

  writeLastIcsCache(decoded)
  log('sync:ok', { bytes: buffer.length, decodedChars: decoded.length })
  sendStatus(source === 'auto' ? 'Stundenplan automatisch aktualisiert.' : 'Sync abgeschlossen.')
  sendResult({ ok: true, source, icsText: decoded })

  if (source === 'manual') {
    lastVerifiedCredentialsHash = credentialsHash(args.username, args.password)
  }

  if (source !== 'auto' && settings.autoRefreshEnabled && settings.encryptedPasswordBase64) {
    lastAutoRefreshAtMs = Date.now()
  }

  return { ok: true, icsText: decoded }
}

/** The window only ever shows the app: no links, no pop-ups, no files dropped onto it. */
function keepOnOwnPage(contents: Electron.WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    // The dev server reloads the page it already shows
    if (event.url !== contents.getURL()) event.preventDefault()
  })
}

function createWindow(): void {
  const iconPath = resolveWindowIconPath()
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 700,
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

  mainWindow.on('closed', () => {
    mainWindow = null
  })
  keepOnOwnPage(mainWindow.webContents)

  if (process.platform !== 'darwin') {
    mainWindow.setAutoHideMenuBar(true)
    mainWindow.setMenuBarVisibility(false)
    mainWindow.removeMenu()
  }

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.on('second-instance', () => {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
})

app.whenReady().then(() => {
  if (!isFirstInstance) return
  settings = loadSettings()
  startOrStopAutoRefresh()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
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

handle('open-ics-file', noInput, async (): Promise<string | null> => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'iCal', extensions: ['ics'] }]
  })

  if (result.canceled || result.filePaths.length === 0) {
    return null
  }

  const filePath = result.filePaths[0]
  const buffer = fs.readFileSync(filePath)
  const content = decodeIcsText(buffer)
  writeLastIcsCache(content)
  return content
})

handle('load-last-ics', noInput, async (): Promise<SavedSchedule | null> => {
  try {
    const p = getLastIcsCachePath()
    if (!fs.existsSync(p)) return null
    return { text: fs.readFileSync(p, 'utf-8'), savedAt: fs.statSync(p).mtimeMs }
  } catch {
    return null
  }
})

handle('clear-cache', noInput, async (): Promise<boolean> => {
  try {
    fs.rmSync(getLastIcsCachePath(), { force: true })
    return true
  } catch {
    return false
  }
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

handle<SyncLogin, SyncOutcome>(
  'sync-trainex-ics',
  syncLoginSchema,
  (login) => runSyncWithCredentials(login, 'manual'),
  { ok: false, error: 'Bitte Login, Passwort und Datum prüfen.' }
)

handle(
  'sync-trainex-ics-saved',
  syncDateSchema,
  async (date): Promise<SyncOutcome> => {
    if (!settings.username || !settings.encryptedPasswordBase64) {
      return { ok: false, error: 'Keine gespeicherten Login-Daten gefunden.' }
    }

    let password: string
    try {
      password = await decryptStoredPassword(settings.encryptedPasswordBase64)
    } catch {
      return { ok: false, error: 'Gespeichertes Passwort konnte nicht entschlüsselt werden.' }
    }

    return runSyncWithCredentials({ ...date, username: settings.username, password }, 'saved')
  },
  { ok: false, error: 'Bitte das Datum prüfen.' }
)

handle('settings:get', noInput, (): Promise<SettingsView> => toPublicSettings(settings))

handle(
  'settings:set',
  settingsInputSchema,
  async (args): Promise<SettingsOutcome> => {
    const previous = settings
    let next = setUsername(previous, args.username)

    const usernameChanged = previous.username !== args.username
    if (usernameChanged) {
      next = clearSavedPassword(next)
      next = setAutoRefreshEnabled(next, false)
    }

    if (args.savePassword) {
      if (!(await canUseEncryption())) {
        return { ok: false, error: 'Verschlüsselung ist auf diesem System nicht verfügbar.' }
      }

      if (args.password) {
        const providedHash = credentialsHash(args.username, args.password)
        if (!lastVerifiedCredentialsHash || lastVerifiedCredentialsHash !== providedHash) {
          return {
            ok: false,
            error:
              'Bitte zuerst einmal erfolgreich synchronisieren, bevor du die Login-Daten speicherst.'
          }
        }

        next = {
          ...next,
          encryptedPasswordBase64: await encryptAndStorePassword(args.password)
        }
      } else if (!next.encryptedPasswordBase64) {
        return { ok: false, error: 'Bitte ein Passwort eingeben, um es zu speichern.' }
      }

      next = setAutoRefreshEnabled(next, args.autoRefreshEnabled)
    } else {
      next = clearSavedPassword(next)
      next = setAutoRefreshEnabled(next, false)
    }

    settings = next
    saveSettings(settings)
    startOrStopAutoRefresh()
    return { ok: true, settings: await toPublicSettings(settings) }
  },
  { ok: false, error: 'Bitte die Eingaben prüfen.' }
)

function getCacheDir(): string {
  return join(app.getPath('userData'), 'cache')
}

function getLastIcsCachePath(): string {
  return join(getCacheDir(), 'latest.ics')
}

function writeLastIcsCache(icsText: string): void {
  const dir = getCacheDir()
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(getLastIcsCachePath(), icsText, 'utf-8')
}
