// Starts the built app with its own profile, so tests never touch the real schedule or login.
/* eslint-disable @typescript-eslint/no-require-imports */
const { app } = require('electron')

const profile = process.env.TRAINEX_TEST_PROFILE
if (!profile) throw new Error('TRAINEX_TEST_PROFILE is not set')

app.setPath('userData', profile)

require('../out/main/index.js')
