import assert from 'assert/strict'
import { execFileSync } from 'child_process'
import { once } from 'events'
import fs from 'fs'
import { createServer } from 'http'
import path from 'path'
import { _electron } from 'playwright'
import { setTimeout as sleep } from 'timers/promises'

assert(process.env.CI, 'Only for GitHub: it replaces the installed app')

process.on('uncaughtException', (error) => {
  console.log(`::error::${String(error.stack).replaceAll('\n', '%0A')}`)
  process.exit(1)
})

export const powershell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()

export function findExe(root) {
  if (!fs.existsSync(root)) return undefined
  return fs
    .readdirSync(root, { recursive: true })
    .map((file) => path.join(root, file))
    .find((file) => path.basename(file) === 'TraiNexDesktop.exe')
}

export const programs = path.join(process.env.LOCALAPPDATA, 'Programs')

export const versionOf = (exe) => powershell(`(Get-Item '${exe}').VersionInfo.FileVersion`)

const LINKS = ['Desktop', 'Programs'].map(
  (folder) =>
    `(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('${folder}') + '\\TraiNex Desktop.lnk')`
)

export function checkShortcuts(exe) {
  const icon = path.join(path.dirname(exe), 'resources/app.asar.unpacked/resources/icon.ico')
  assert(fs.existsSync(icon), `${icon} is missing`)
  for (const link of LINKS) assert.equal(powershell(`${link}.IconLocation`), `${icon},0`)
}

export function useOldShortcuts(exe) {
  for (const link of LINKS) {
    powershell(`$link = ${link}; $link.IconLocation = '${exe},0'; $link.Save()`)
  }
}

export async function until(what, check) {
  const end = Date.now() + 120_000
  while (!(await check())) {
    assert(Date.now() < end, `Waited in vain: ${what}`)
    await sleep(2000)
  }
  console.log(what)
}

const hasUpdateWindow = () =>
  powershell(`(Get-Process).MainWindowTitle -eq 'TraiNex Desktop aktualisieren'`) !== ''

function hasToldApp() {
  const folder = path.join(process.env.LOCALAPPDATA, 'trainex-desktop-updater', 'pending')
  return fs.readdirSync(folder).some((file) => file.endsWith('.exe.open'))
}

export async function updateToNewer(exe, { look = () => {}, waitsForWindow }) {
  const config = path.join(path.dirname(exe), 'resources', 'app-update.yml')
  const shipped = fs.readFileSync(config, 'utf8')
  console.log(shipped)
  for (const line of ['provider: github', 'owner: Lp04-Bruno', 'repo: trainex-desktop']) {
    assert(shipped.includes(line), `app-update.yml lacks ${line}`)
  }

  const server = createServer((req, res) => {
    const file = path.join('dist-newer', path.basename(req.url.split('?')[0]))
    const found = fs.existsSync(file) && !file.endsWith('.blockmap')
    console.log(req.method, req.url, found)
    if (!found) return res.writeHead(404).end()
    res.writeHead(200, { 'content-length': fs.statSync(file).size })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  fs.writeFileSync(config, shipped.replace('provider: github', `provider: generic\nurl: ${url}`))

  const app = await _electron.launch({ executablePath: exe })
  const page = await app.firstWindow()
  page.setDefaultTimeout(120_000)
  await page.getByRole('button', { name: 'Einstellungen, neue Version verfügbar' }).click()
  await look(page)
  await page.getByText('Version 99.0.0 ist verfügbar', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Installieren' }).click()
  // Playwright reports the end only once the installer has ended too
  const ended = once(app.process(), 'exit', { signal: AbortSignal.timeout(60_000) })
  await page.getByRole('button', { name: 'Neu starten' }).click()
  await ended
  if (waitsForWindow) assert(hasToldApp(), 'The app has ended before the update had a window')
  await until('The update has a window', hasUpdateWindow)

  const windowTitle = () =>
    powershell(
      `Get-Process TraiNexDesktop -ErrorAction SilentlyContinue | Where-Object Path -eq '${exe}' | ForEach-Object MainWindowTitle | Where-Object { $_ }`
    )
  await until(
    '99.0.0 is installed and has started by itself',
    () => fs.existsSync(exe) && versionOf(exe) === '99.0.0' && windowTitle() === 'TraiNex Desktop'
  )
  await until('The window of the update has closed', () => !hasUpdateWindow())
  powershell('Stop-Process -Name TraiNexDesktop -Force')
  server.close()
  server.closeAllConnections()
}
