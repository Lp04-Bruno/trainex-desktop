import {
  app,
  BrowserWindow,
  nativeTheme,
  screen,
  type BaseWindow,
  type TitleBarOverlayOptions,
  type WebContents,
  type WebFrameMain
} from 'electron'
import { EventEmitter } from 'events'
import { join } from 'path'
import { setTimeout as wait } from 'timers/promises'
import { dayKeyFromDate } from '../../shared/date'
import type { EventName, Payload } from '../../shared/requests'
import { appIcon, resource } from '../resources'
import type { SettingsService } from '../settings/SettingsService'
import { openStartWindow } from './startWindow'
import { placeOnScreen } from './windowPlace'

export class MainWindow extends EventEmitter<{ ready: []; reopened: [] }> {
  private window: BrowserWindow | null = null
  private startWindow: BaseWindow | null = null
  private inTray = false
  private quitting = false

  constructor(
    private readonly settings: SettingsService,
    private readonly goesToTray: () => boolean
  ) {
    super()
    app.on('before-quit', () => {
      this.quitting = true
    })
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
    const icon = appIcon()
    const saved = this.settings.current.window
    const screens = screen.getAllDisplays().map((display) => display.workArea)
    const place = saved && placeOnScreen(saved, screens)

    const window = new BrowserWindow({
      width: 1100,
      height: 720,
      ...place,
      show: false,
      minWidth: 640,
      minHeight: 400,
      titleBarStyle: 'hidden',
      titleBarOverlay: windowButtons(),
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1a26' : '#ffffff',
      ...(icon ? { icon } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js')
      }
    })

    this.window = window
    const fallback = setTimeout(() => this.show(), 5000)
    window.once('show', async () => {
      clearTimeout(fallback)
      await firstPaint(window)
      this.closeStartWindow()
      if (!window.isDestroyed()) this.emit('ready')
    })
    window.on('close', (event) => {
      this.rememberPlace(window)
      if (this.quitting || !this.goesToTray()) return
      event.preventDefault()
      this.inTray = true
      window.hide()
    })
    window.on('session-end', () => this.rememberPlace(window))
    window.on('closed', () => {
      this.closeStartWindow()
      this.window = null
      // A sync may still be using its hidden window, which would keep the app running
      app.quit()
    })
    keepOnOwnPage(window.webContents)
    window.removeMenu()

    if (process.env.ELECTRON_RENDERER_URL) {
      window.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      window.loadFile(join(__dirname, '../renderer/index.html'))
    }

    const picture = resource('splash.png')
    if (!picture) return
    const over = place && saved?.maximized ? screen.getDisplayMatching(place).workArea : place
    // Opened any sooner, it would hold up the page with the plan
    setTimeout(() => {
      if (this.window && !this.isVisible) this.startWindow = openStartWindow(picture, over)
    })
  }

  show(): void {
    if (!this.window || this.isVisible) return
    if (this.settings.current.window?.maximized) this.window.maximize()
    this.window.show()
  }

  bringToFront(): void {
    if (!this.window || this.startWindow) return
    if (this.inTray) {
      this.inTray = false
      this.send('openDay', dayKeyFromDate(new Date()))
      this.emit('reopened')
    }
    if (this.window.isMinimized()) this.window.restore()
    this.window.show()
    this.window.focus()
  }

  private closeStartWindow(): void {
    this.startWindow?.destroy()
    this.startWindow = null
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
