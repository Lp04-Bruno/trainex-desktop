const { EventEmitter } = require('events')
const fs = require('fs')
const Module = require('module')
const path = require('path')
const electron = require('electron')

const { app } = electron

const profile = process.env.TRAINEX_TEST_PROFILE
if (!profile) throw new Error('TRAINEX_TEST_PROFILE is not set')

app.setPath('userData', profile)

if (process.env.TRAINEX_TEST_PAGES) {
  require('./recordPages.cjs').recordPages(process.env.TRAINEX_TEST_PAGES)
}

if (process.env.TRAINEX_TEST_UPDATES) {
  const { autoUpdater } = require('electron-updater')
  const config = path.join(profile, 'app-update.yml')
  const lines = ['provider: generic', `url: ${process.env.TRAINEX_TEST_UPDATES}`]
  fs.mkdirSync(profile, { recursive: true })
  fs.writeFileSync(config, [...lines, 'updaterCacheDirName: updates'].join('\n'))
  autoUpdater.updateConfigPath = config
  autoUpdater.forceDevUpdateConfig = true
  autoUpdater.autoInstallOnAppQuit = false
}

// Messages and the icon next to the clock are collected for the tests. Already creating a real one would add Electron to the start
// menu, where Windows expects every app that shows messages.
if (process.env.TRAINEX_TEST_NOTICES) {
  globalThis.notices = []
  class TestNotification extends EventEmitter {
    static isSupported = () => true
    constructor(options) {
      super()
      Object.assign(this, options)
    }
    show() {
      globalThis.notices.push(this)
    }
  }
  globalThis.tray = null
  class TestTray extends EventEmitter {
    constructor(icon) {
      super()
      this.icon = icon
      globalThis.tray = this
    }
    getBounds() {
      const { workArea } = electron.screen.getPrimaryDisplay()
      return {
        x: workArea.x + workArea.width - 200,
        y: workArea.y + workArea.height,
        width: 24,
        height: 24
      }
    }
    setToolTip(text) {
      this.toolTip = text
    }
    popUpContextMenu(menu) {
      this.menu = menu
    }
    destroy() {
      globalThis.tray = null
    }
  }
  const testElectron = Object.create(electron, {
    Notification: { value: TestNotification },
    Tray: { value: TestTray }
  })
  const load = Module._load
  Module._load = (name, ...rest) => (name === 'electron' ? testElectron : load(name, ...rest))
}

require('../out/main/index.js')
