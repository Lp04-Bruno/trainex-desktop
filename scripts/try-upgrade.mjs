import assert from 'assert/strict'
import { execFileSync } from 'child_process'
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import { _electron } from 'playwright'
import { checkShortcuts, findExe, programs, updateToNewer, versionOf } from './installed.mjs'

const RELEASE = 'https://github.com/Lp04-Bruno/trainex-desktop/releases/latest/download'
const LOGIN = { username: 'test.nutzer', password: 'Geheim äß"<b>' }

async function download(name) {
  const response = await fetch(`${RELEASE}/${name}`)
  assert(response.ok, `${name}: ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

const [info, installer] = await Promise.all([
  download('latest.yml').then(String),
  download('TraiNex-Desktop-Setup.exe')
])
const released = info.match(/^version: (.+)$/m)[1]
const checksum = createHash('sha512').update(installer).digest('base64')
assert(info.includes(checksum), 'The download is damaged')
const setup = path.resolve('released-setup.exe')
fs.writeFileSync(setup, installer)

const profile = path.join(process.env.APPDATA, 'trainex-desktop')
fs.rmSync(profile, { recursive: true, force: true })
execFileSync(setup, ['/S', '/currentuser'])
const exe = findExe(programs)
assert.equal(versionOf(exe), released)

async function use(work) {
  const app = await _electron.launch({ executablePath: exe })
  const result = await work(app, await app.firstWindow())
  await app.close()
  return result
}

const encryptedPasswordBase64 = await use((app) =>
  app.evaluate(
    async ({ safeStorage }, password) =>
      (await safeStorage.encryptStringAsync(password)).toString('base64'),
    LOGIN.password
  )
)

const day = new Date()
const stamp = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
  .map((n) => String(n).padStart(2, '0'))
  .join('')
const calendar = (name) =>
  [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    `SUMMARY:${name} - SEM 1.12 - phwt_trainex`,
    `DTSTART:${stamp}T081500`,
    `DTEND:${stamp}T235900`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
const imported = {
  id: '1',
  name: 'Sport',
  importedAt: 1,
  hidden: false,
  icsText: calendar('Training')
}
const settings = {
  version: 1,
  username: LOGIN.username,
  encryptedPasswordBase64,
  // Keeps the app from trying the made-up login at TraiNex
  loginRejected: true,
  theme: 'dark',
  notifyChanges: false,
  lastVersion: released
}
const save = (name, content) => fs.writeFileSync(path.join(profile, name), content)
fs.mkdirSync(path.join(profile, 'cache'), { recursive: true })
save('cache/latest.ics', calendar('Umstieg'))
save('cache/calendars.json', JSON.stringify([imported]))
save('settings.json', JSON.stringify(settings))

// Up to 1.1.3, the app ends at once
await updateToNewer(exe, { waitsForWindow: !/^1\.(0|1)\./.test(released) })
checkShortcuts(exe)

await use(async (app, page) => {
  page.setDefaultTimeout(60_000)
  for (const name of ['Umstieg', 'Training']) {
    await page.getByRole('region', { name: 'Tag' }).getByText(name).first().waitFor()
  }
  const kept = JSON.parse(fs.readFileSync(path.join(profile, 'settings.json'), 'utf8'))
  const { username, theme, notifyChanges } = settings
  assert.deepEqual(
    { username: kept.username, theme: kept.theme, notifyChanges: kept.notifyChanges },
    { username, theme, notifyChanges }
  )
  const password = await app.evaluate(
    async ({ safeStorage }, saved) =>
      (await safeStorage.decryptStringAsync(Buffer.from(saved, 'base64'))).result,
    kept.encryptedPasswordBase64
  )
  assert.equal(password, LOGIN.password)
})
console.log(`${released} has updated itself, and everything saved is still there`)
