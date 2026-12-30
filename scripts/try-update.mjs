import assert from 'assert/strict'
import fs from 'fs'
import { createServer } from 'http'
import path from 'path'
import { _electron } from 'playwright'
import {
  checkShortcuts,
  findExe,
  powershell,
  programs,
  until,
  useOldShortcuts,
  versionOf
} from './installed.mjs'

const exe = findExe(programs)
assert(exe, 'The app is not installed')
checkShortcuts(exe)
useOldShortcuts(exe)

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
const licenses = await page.evaluate('window.api.getLicenses()')
assert(licenses.length > 10, 'The licenses are missing')
await page.getByText('Version 99.0.0 ist verfügbar', { exact: true }).waitFor()
await page.getByRole('button', { name: 'Installieren' }).click()
const ended = app.waitForEvent('close', { timeout: 60_000 })
await page.getByRole('button', { name: 'Neu starten' }).click()
await ended

const windowTitle = () =>
  powershell(
    `Get-Process TraiNexDesktop -ErrorAction SilentlyContinue | Where-Object Path -eq '${exe}' | ForEach-Object MainWindowTitle | Where-Object { $_ }`
  )
await until(
  '99.0.0 is installed and has started by itself',
  () => fs.existsSync(exe) && versionOf(exe) === '99.0.0' && windowTitle() === 'TraiNex Desktop'
)
checkShortcuts(exe)

powershell('Stop-Process -Name TraiNexDesktop -Force')
server.close()
server.closeAllConnections()
