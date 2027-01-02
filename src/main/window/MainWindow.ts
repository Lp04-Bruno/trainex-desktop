import {
  app,
  BrowserWindow,
  nativeTheme,
  screen,
  type BaseWindow,
  type Rectangle,
  type TitleBarOverlayOptions,
  type WebContents,
  type WebFrameMain
} from 'electron'
import { EventEmitter } from 'events'
import fs from 'fs'
import { join } from 'path'
import { setTimeout as wait } from 'timers/promises'
import type { Opening } from '../../shared/api'
import { dayKeyFromDate } from '../../shared/date'
import type { EventName, Payload } from '../../shared/requests'
import type { SettingsService } from '../settings/SettingsService'
import { openStartWindow } from './startWindow'
import { placeOnScreen } from './windowPlace'

export const PRELOAD = join(__dirname, '../preload/index.js')

export class MainWindow extends EventEmitter<{ ready: [] }> {
  private window: BrowserWindow | null = null
  private startWindow: BaseWindow | null = null
  private opening: Opening | null = null
  private quitting = false

  constructor(
    private readonly settings: SettingsService,
    private readonly goesToTray: () => boolean
  ) {
    super()
    app.on('before-quit', () => {
      this.quitting = true
    })
    // Without a listener, Electron quits as soon as the window has gone to the tray
    app.on('window-all-closed', () => {})
    nativeTheme.on('updated', () => this.window?.setTitleBarOverlay(windowButtons()))
  }

  get current(): BrowserWindow | null {
    return this.window
  }

  get isVisible(): boolean {
    return Boolean(this.window?.isVisible())
  }

  shows(frame: WebFrameMain | null): boolean {
    return this.window !== null && frame === this.window.webContents.mainFrame
  }

  send<Name extends EventName>(
    name: Name,
    ...payload: Payload<Name> extends void ? [] : [Payload<Name>]
  ): void {
    this.window?.webContents.send(name, ...payload)
  }

  open(): void {
    const place = this.savedPlace()
    this.create(place)

    const picture = resource('splash.png')
    if (!picture) return
    const { maximized } = this.settings.current.window ?? {}
    const over = place && maximized ? screen.getDisplayMatching(place).workArea : place
    // Opened any sooner, it would hold up the page with the plan
    setTimeout(() => {
      if (this.window && !this.isVisible) this.startWindow = openStartWindow(picture, over)
    })
  }

  private create(place = this.savedPlace()): void {
    const icon = appIcon()
    const window = new BrowserWindow({
      width: 1100,
      height: Math.min(760, screen.getPrimaryDisplay().workAreaSize.height),
      ...place,
      show: false,
      minWidth: 640,
      minHeight: 400,
      titleBarStyle: 'hidden',
      titleBarOverlay: windowButtons(),
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1a26' : '#ffffff',
      ...(icon ? { icon } : {}),
      webPreferences: {
        preload: PRELOAD
      }
    })

    this.window = window
    const fallback = setTimeout(() => this.show(), 5000)
    window.once('show', async () => {
      clearTimeout(fallback)
      await firstPaint(window)
      this.closeStartWindow()
      if (!this.quitting) this.emit('ready')
    })
    window.on('close', () => {
      this.rememberPlace(window)
      clearTimeout(fallback)
      this.closeStartWindow()
      // Not only once it is closed: until then, a click on the tray would reach a destroyed window
      this.window = null
      this.opening = null
    })
    window.on('session-end', () => this.rememberPlace(window))
    window.on('closed', () => {
      if (this.goesToTray()) return
      // A sync may still be using its hidden window, which would keep the app running
      app.quit()
    })
    window.removeMenu()
    loadPage(window, 'index.html')
  }

  show(): void {
    if (!this.window || this.isVisible) return
    if (this.settings.current.window?.maximized) this.window.maximize()
    this.window.show()
  }

  bringToFront(noticeDay?: string): void {
    if (noticeDay) this.send('openDay', noticeDay)
    if (this.window?.isMinimized()) this.window.restore()
    if (this.window && this.isVisible) {
      this.window.show()
      this.window.focus()
      return
    }

    if (noticeDay) this.opening = { dayKey: noticeDay, fromNotice: true }
    if (this.window) return
    this.opening ??= { dayKey: dayKeyFromDate(new Date()), fromNotice: false }
    this.create()
  }

  /** The day a new page starts with, null if it may choose one itself. */
  takeOpening(): Opening | null {
    const { opening } = this
    this.opening = null
    return opening
  }

  private closeStartWindow(): void {
    this.startWindow?.destroy()
    this.startWindow = null
  }

  private savedPlace(): Rectangle | undefined {
    const saved = this.settings.current.window
    const screens = screen.getAllDisplays().map((display) => display.workArea)
    return saved && placeOnScreen(saved, screens)
  }

  private rememberPlace(window: BrowserWindow): void {
    this.settings.change({
      window: { ...window.getNormalBounds(), maximized: window.isMaximized() }
    })
  }
}

function windowButtons(): TitleBarOverlayOptions {
  const [color, symbolColor] = nativeTheme.shouldUseDarkColors
    ? ['#172534', '#e8edf2']
    : ['#f3f5f7', '#18222c']
  return { color, symbolColor, height: 47 }
}

export function loadPage(window: BrowserWindow, page: 'index.html' | 'glance.html'): void {
  keepOnOwnPage(window.webContents)
  const { ELECTRON_RENDERER_URL } = process.env
  if (ELECTRON_RENDERER_URL) void window.loadURL(`${ELECTRON_RENDERER_URL}/${page}`)
  else void window.loadFile(join(__dirname, '../renderer', page))
}

function keepOnOwnPage(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    if (event.url !== contents.getURL()) event.preventDefault()
  })
}

// Without a limit it would wait for ever behind other windows, where nothing is drawn
function firstPaint({ webContents }: BrowserWindow): Promise<unknown> {
  const painted = webContents.executeJavaScript(
    'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))'
  )
  return Promise.race([painted, wait(1000)]).catch(() => {})
}

export function resource(file: string): string | undefined {
  return [
    join(process.resourcesPath, 'app.asar.unpacked', 'resources', file),
    join(app.getAppPath(), 'resources', file),
    join(process.cwd(), 'resources', file)
  ].find((path) => fs.existsSync(path))
}

export const appIcon = (): string | undefined => resource('icon.ico')
