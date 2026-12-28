// Starts the built app with an empty profile of its own, to try it out with a real TraiNex login
// without touching the installed app. The profile is emptied at the next start.
const { spawn } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const electron = require('electron')

const profile = path.join(os.tmpdir(), 'trainex-desktop-test')
fs.rmSync(profile, { recursive: true, force: true })
fs.mkdirSync(profile)

console.log(`Testprofil: ${profile}`)
console.log(`Log:        ${path.join(profile, 'logs', 'trainex-sync.log')}`)

spawn(electron, [path.join(__dirname, '..', 'e2e', 'main.cjs')], {
  stdio: 'inherit',
  env: { ...process.env, TRAINEX_TEST_PROFILE: profile }
}).on('exit', (code) => process.exit(code ?? 1))
