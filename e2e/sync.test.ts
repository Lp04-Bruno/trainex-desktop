import fs from 'fs'
import path from 'path'
import type { Page } from 'playwright/test'
import { expect, test } from './testApp'
import { LOGIN, startTrainexServer, type TrainexServer } from './trainexServer'

const now = new Date()
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((n) => String(n).padStart(2, '0'))
  .join('')
const calendar = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'SUMMARY:Qualitätsprüfung - Raum 204 - phwt_trainex',
  `DTSTART:${today}T081500`,
  `DTEND:${today}T094500`,
  'END:VEVENT',
  'END:VCALENDAR'
].join('\r\n')

let server: TrainexServer
test.beforeEach(async () => {
  server = await startTrainexServer(calendar)
})
test.afterEach(() => server.close())

async function load(page: Page, password: string): Promise<void> {
  await page.getByPlaceholder('TraiNex Login').fill(LOGIN.username)
  await page.getByPlaceholder('TraiNex Passwort').fill(password)
  await page.getByRole('button', { name: 'Stundenplan laden' }).click()
}

test('loads the schedule from TraiNex and starts logged out the next time', async ({
  start,
  dir
}) => {
  const app = await start({ TRAINEX_BASE_URL: server.url })
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(server.requests.slice(0, 2)).toEqual(['GET ', 'POST start.cfm'])
  // The address that works is asked first, without a detour
  expect(server.requests.join()).not.toContain('listenansicht_kt')

  // A leftover session would let a wrong password through
  await load(page, 'falsch')
  await expect(page.getByRole('alert')).toContainText('Login fehlgeschlagen')

  const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  expect(windows).toBe(1)
  const log = fs.readFileSync(path.join(dir, 'profile', 'logs', 'trainex-sync.log'), 'utf-8')
  expect(log).toContain('sync:fetch-ok')
  for (const secret of [LOGIN.username, 'Geheim', 'falsch']) expect(log).not.toContain(secret)
})

test('names maintenance and falls back to the page with the calendar link', async ({
  start,
  dir
}) => {
  const page = await (await start({ TRAINEX_BASE_URL: server.url })).firstWindow()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  server.mode.maintenance = true
  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Wartung')

  server.mode.maintenance = false
  server.mode.needsVisit = true
  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(fs.readFileSync(path.join(dir, 'profile', 'cache', 'latest.ics'), 'utf-8')).toBe(calendar)
})

test('deletes everything personal on request, and keeps no second copy before', async ({
  start,
  dir
}) => {
  const app = await start({ TRAINEX_BASE_URL: server.url })
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  })
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(filesWith(dir, 'Raum 204')).toEqual(['latest.ics'])
  expect(filesWith(dir, LOGIN.username)).toEqual(['settings.json'])

  await page.getByLabel(/Fehlersuche/).check()
  await load(page, LOGIN.password)
  await expect.poll(() => filesWith(dir, 'Raum 204')).toEqual(['last-sync.ics', 'latest.ics'])

  await page.getByRole('button', { name: 'Alle lokalen Daten löschen' }).click()
  await expect(page.locator('.sidebar')).toContainText('Lade deinen Stundenplan')
  expect(filesWith(dir, 'Raum 204')).toEqual([])
  expect(filesWith(dir, LOGIN.username)).toEqual([])
  expect(filesWith(dir, 'sync:')).toEqual([])
})

test('says when the automatic refresh fails and does not repeat a refused password', async ({
  start
}) => {
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).toISOString()
  const env = { TRAINEX_BASE_URL: server.url, TRAINEX_TEST_NOW: noon }

  // Save the login and switch the automatic refresh on
  let app = await start(env)
  let page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  await page.getByLabel(/verschlüsselt speichern/).check()
  await page.getByLabel(/Automatisch aktualisieren/).check()
  await page.getByRole('button', { name: 'Einstellungen speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Einstellungen gespeichert')
  await app.close()

  // TraiNex is down when the app starts: the old schedule stays, the button for it says why
  server.mode.maintenance = true
  app = await start(env)
  page = await app.firstWindow()
  const age = page.locator('.btn--danger')
  await expect(age).toContainText('Stand')
  await expect(page.locator('.agenda')).toContainText('Qualitätsprüfung')
  await expect(page.locator('.notice')).toBeHidden()
  await age.click()
  const reason = page.getByRole('dialog')
  await expect(reason).toContainText('Wartung')
  await expect(reason).toContainText('Stand von heute')

  server.mode.maintenance = false
  await reason.getByRole('button', { name: 'Jetzt versuchen' }).click()
  await expect(age).toBeHidden()
  await expect(page.getByRole('button', { name: /^Stand/ })).toBeVisible()
  await app.close()

  // The password was changed: asked once, then never again, not even after a restart
  server.mode.passwordChanged = true
  app = await start(env)
  await expect((await app.firstWindow()).locator('.notice')).toContainText('Login fehlgeschlagen')
  await app.close()
  const attempts = (): number => server.requests.filter((r) => r.startsWith('POST')).length
  const before = attempts()

  page = await (await start(env)).firstWindow()
  await expect(page.locator('.notice')).toContainText('abgelehnt')
  await expect(page.locator('.notice')).toContainText('Zur Anmeldung')
  await page.waitForTimeout(1500) // long enough for an attempt that must not happen
  expect(attempts()).toBe(before)
})

/** Names of the files in the profile that contain the text, however Chromium stored it. */
function filesWith(dir: string, text: string): string[] {
  const needles = [Buffer.from(text, 'utf-8'), Buffer.from(text, 'utf16le')]
  return fs
    .readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .filter((entry) => {
      try {
        const bytes = fs.readFileSync(path.join(entry.parentPath, entry.name))
        return needles.some((needle) => bytes.includes(needle))
      } catch {
        return false // locked by the running app
      }
    })
    .map((entry) => entry.name)
    .sort()
}
