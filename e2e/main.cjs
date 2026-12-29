// Starts the built app with its own profile, so tests never touch the real schedule or login.
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/explicit-function-return-type */
const { EventEmitter } = require('events')
const Module = require('module')
const electron = require('electron')

const { app } = electron

const profile = process.env.TRAINEX_TEST_PROFILE
if (!profile) throw new Error('TRAINEX_TEST_PROFILE is not set')

app.setPath('userData', profile)

// Messages are collected for the tests. Already creating a real one would add Electron to the start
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
  // Electron does not let its own object be changed
  const testElectron = Object.create(electron, { Notification: { value: TestNotification } })
  const load = Module._load
  Module._load = (name, ...rest) => (name === 'electron' ? testElectron : load(name, ...rest))
}

require('../out/main/index.js')
