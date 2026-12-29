// Updates the installed app to the version in dist-newer, just as a user would. For GitHub only:
// on a PC in use it would replace the installed app. Comes after try-installer.ps1.
import assert from 'assert/strict'
import { execFileSync } from 'child_process'
import fs from 'fs'
import { createServer } from 'http'
import path from 'path'
import { setTimeout as sleep } from 'timers/promises'
import { _electron } from 'playwright'

assert(process.env.CI, 'Only for GitHub, see above')

// Also shown on the page of the run, whose log needs an account
process.on('uncaughtException', (error) => {
  console.log(`::error::${String(error.stack).replaceAll('\n', '%0A')}`)
  process.exit(1)
})

const programs = path.join(process.env.LOCALAPPDATA, 'Programs')
const exe = fs
  .readdirSync(programs, { recursive: true })
  .map((file) => path.join(programs, file))
  .find((file) => path.basename(file) === 'TraiNexDesktop.exe')
assert(exe, 'The app is not installed')
const powershell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()
const installedVersion = () => powershell(`(Get-Item '${exe}').VersionInfo.FileVersion`)

// Where the app looks for new versions, before it is pointed to this PC
const config = path.join(path.dirname(exe), 'resources', 'app-update.yml')
const shipped = fs.readFileSync(config, 'utf8')
console.log(shipped)
for (const line of ['provider: github', 'owner: Lp04-Bruno', 'repo: trainex-desktop']) {
  assert(shipped.includes(line), `app-update.yml lacks ${line}`)
}

const server = createServer((req, res) => {
  const file = path.join('dist-newer', path.basename(req.url.split('?')[0]))
  console.log(req.method, req.url, fs.existsSync(file))
  if (!fs.existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-length': fs.statSync(file).size })
  fs.createReadStream(file).pipe(res)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
fs.writeFileSync(
  config,
  shipped.replace(
    /provider: github/,
    `provider: generic\nurl: http://127.0.0.1:${server.address().port}`
  )
)

const before = installedVersion()
const app = await _electron.launch({ executablePath: exe })
const page = await app.firstWindow()
page.setDefaultTimeout(120_000)
await page.getByRole('button', { name: 'Einstellungen, neue Version verfügbar' }).click()
await page.getByText('Version 99.0.0 ist verfügbar', { exact: true }).waitFor()
await page.getByRole('button', { name: 'Installieren' }).click()
const ended = app.waitForEvent('close', { timeout: 60_000 })
await page.getByRole('button', { name: 'Neu starten' }).click()
await ended
console.log(`${before} has ended to be updated`)

// Installed without a question and started again, which then shows its window
const windowTitle = () =>
  powershell(
    `Get-Process TraiNexDesktop -ErrorAction SilentlyContinue | Where-Object Path -eq '${exe}' | ForEach-Object MainWindowTitle | Where-Object { $_ }`
  )
const end = Date.now() + 120_000
while (
  !fs.existsSync(exe) ||
  installedVersion() !== '99.0.0' ||
  windowTitle() !== 'TraiNex Desktop'
) {
  assert(Date.now() < end, 'The newer version was not installed and started')
  await sleep(2000)
}
console.log('99.0.0 is installed and has started by itself')

powershell('Stop-Process -Name TraiNexDesktop -Force')
server.close()
server.closeAllConnections()
