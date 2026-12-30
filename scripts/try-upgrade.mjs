import assert from 'assert/strict'
import { execFileSync } from 'child_process'
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import { _electron } from 'playwright'
import { checkShortcuts, findExe, powershell, programs, until, versionOf } from './installed.mjs'

const OLD = {
  url: 'https://github.com/Lp04-Bruno/trainex-desktop/releases/download/v0.1.4/TraiNex-Desktop-0.1.4-Setup-Requires-Edge.exe',
  sha256: 'cea831b2419c48ac06f187c763c4597f36dce634f5e7960d0f4332e217ccfca2'
}
const KEY =
  'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\993ff691-c6a1-5082-904a-024e13d839be'
const LOGIN = { username: 'test.nutzer', password: 'Geheim äß"<b>' }

const newSetup = path.resolve('dist/TraiNex-Desktop-Setup.exe')
const newVersion = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const oldSetup = path.resolve('old-setup.exe')
const download = Buffer.from(await (await fetch(OLD.url)).arrayBuffer())
assert.equal(createHash('sha256').update(download).digest('hex'), OLD.sha256)
fs.writeFileSync(oldSetup, download)

const profile = path.join(process.env.APPDATA, 'trainex-desktop')
const allUsers = path.join(process.env.ProgramFiles, 'TraiNexDesktop')
const isListed = (root) => powershell(`Test-Path '${root}:\\${KEY}'`) === 'True'
const listed = (root) => powershell(`(Get-ItemProperty '${root}:\\${KEY}').DisplayVersion`)

async function uninstall(root) {
  const command = powershell(`(Get-ItemProperty '${root}:\\${KEY}').QuietUninstallString`)
  const [, file, args] = command.match(/^"([^"]+)" (.*)$/)
  execFileSync(file, args.split(' '))
  await until(`${root} is uninstalled`, () => !isListed(root))
}

async function start(exe, use) {
  const app = await _electron.launch({ executablePath: exe })
  const page = await app.firstWindow()
  page.setDefaultTimeout(60_000)
  await use(page, app)
  await app.close()
}

await uninstall('HKCU')
fs.rmSync(profile, { recursive: true, force: true })

const day = new Date()
const stamp = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
  .map((n) => String(n).padStart(2, '0'))
  .join('')
fs.mkdirSync(path.join(profile, 'cache'), { recursive: true })
fs.writeFileSync(
  path.join(profile, 'cache', 'latest.ics'),
  [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'SUMMARY:Umstieg - SEM 1.12 - phwt_trainex',
    `DTSTART:${stamp}T081500`,
    `DTEND:${stamp}T235900`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
)

execFileSync(oldSetup, ['/S', '/currentuser'])
let exe = findExe(programs)
assert.equal(listed('HKCU'), '0.1.4')
await start(exe, (_page, app) =>
  app.evaluate(({ app, safeStorage }, { username, password }) => {
    const { writeFileSync } = process.getBuiltinModule('fs')
    const settings = {
      version: 1,
      username,
      encryptedPasswordBase64: safeStorage.encryptString(password).toString('base64'),
      autoRefreshEnabled: false
    }
    writeFileSync(`${app.getPath('userData')}/settings.json`, JSON.stringify(settings))
  }, LOGIN)
)

execFileSync(newSetup, ['/S', '/currentuser'])
exe = findExe(programs)
assert.equal(versionOf(exe), newVersion)
assert.equal(listed('HKCU'), newVersion)
checkShortcuts(exe)
await start(exe, async (page, app) => {
  await page.getByRole('heading', { name: 'Version 1.0.0' }).waitFor()
  await page.getByRole('button', { name: 'Schließen' }).click()
  await page.locator('.agenda').getByText('Umstieg').waitFor()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByText(LOGIN.username).waitFor()
  await page.getByRole('button', { name: 'Abmelden' }).waitFor()
  const password = await app.evaluate(async ({ app, safeStorage }) => {
    const { readFileSync } = process.getBuiltinModule('fs')
    const saved = JSON.parse(readFileSync(`${app.getPath('userData')}/settings.json`, 'utf8'))
    const bytes = Buffer.from(saved.encryptedPasswordBase64, 'base64')
    return (await safeStorage.decryptStringAsync(bytes)).result
  })
  assert.equal(password, LOGIN.password)
})
console.log(`0.1.4 was replaced by ${newVersion}, schedule and login are still there`)

await uninstall('HKCU')
execFileSync(oldSetup, ['/S', '/allusers'])
assert.equal(listed('HKLM'), '0.1.4')
assert(findExe(allUsers), '0.1.4 is not where all users would have it')
execFileSync(newSetup, ['/S', '/currentuser'])
exe = findExe(programs)
assert.equal(versionOf(exe), newVersion)
assert.equal(listed('HKCU'), newVersion)
assert(isListed('HKLM'), '0.1.4 for all users is no longer there')
await start(exe, async (page) => {
  await page.getByRole('button', { name: 'alte Version noch installiert' }).click()
  await page.getByRole('button', { name: 'Entfernen' }).click()
  await until('0.1.4 for all users is gone', () => !isListed('HKLM') && !findExe(allUsers))
  await page.getByText('Die alte Version 0.1.4').waitFor({ state: 'detached' })
  await page.getByText(`Version ${newVersion}`).waitFor()
})
assert.equal(versionOf(exe), newVersion)
assert.equal(listed('HKCU'), newVersion)
assert(fs.existsSync(path.join(profile, 'cache', 'latest.ics')))
