import { BrowserWindow, nativeTheme, screen, type Rectangle, type WebFrameMain } from 'electron'
import { loadPage, PRELOAD } from './MainWindow'
import { placeBeside } from './windowPlace'

const WIDTH = 340

export class Glance {
  private window: BrowserWindow | null = null
  private icon: Rectangle | null = null
  private closedAt = 0

  shows(frame: WebFrameMain | null): boolean {
    return this.window !== null && frame === this.window.webContents.mainFrame
  }

  toggle(icon: Rectangle): void {
    // The same click has just closed it by taking its focus, or it is the second half of a double click
    const isSameClick = Date.now() - this.closedAt < 400
    if (this.window) this.close()
    else if (!isSameClick) this.open(icon)
  }

  fit(height: number): void {
    if (!this.window || !this.icon) return
    const { workArea } = screen.getDisplayMatching(this.icon)
    this.window.setBounds(placeBeside(this.icon, { width: WIDTH, height }, workArea))
    if (!this.window.isVisible()) this.window.show()
  }

  close(): void {
    const { window } = this
    if (!window) return
    this.window = null
    this.closedAt = Date.now()
    window.destroy()
  }

  private open(icon: Rectangle): void {
    const window = new BrowserWindow({
      width: WIDTH,
      height: 200,
      show: false,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1a26' : '#ffffff',
      webPreferences: { preload: PRELOAD }
    })
    this.window = window
    this.icon = icon
    window.on('blur', () => this.close())
    window.on('closed', () => {
      this.window = null
    })
    loadPage(window, 'glance.html')
  }
}
