// Starts the built app with its own profile, so tests never touch the real schedule or login.
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/explicit-function-return-type */
const { app } = require('electron')

const profile = process.env.TRAINEX_TEST_PROFILE
if (!profile) throw new Error('TRAINEX_TEST_PROFILE is not set')

app.setPath('userData', profile)

// The automatic refresh only runs during the day, tests also run at night
if (process.env.TRAINEX_TEST_NOW) {
  const shift = Date.parse(process.env.TRAINEX_TEST_NOW) - Date.now()
  const RealDate = Date
  global.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [RealDate.now() + shift]))
    }
    static now() {
      return RealDate.now() + shift
    }
  }
}

require('../out/main/index.js')
