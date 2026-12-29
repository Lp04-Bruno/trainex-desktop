import fs from 'fs'
import path from 'path'
import type { ElectronApplication, Page } from 'playwright/test'
import { addDays, dayKeyFromDate } from '../src/shared/date'
import { appWindow, expect, test } from './testApp'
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
  // Until midnight, because the app does not announce changes of a lesson that is over
  `DTEND:${today}T235900`,
  'END:VEVENT',
  'END:VCALENDAR'
].join('\r\n')

let server: TrainexServer
test.beforeEach(async () => {
  server = await startTrainexServer(calendar)
})
test.afterEach(() => server.close())

/** Answers the dialog of the app with a file that has this content. */
async function chooseFile(app: ElectronApplication, file: string, ics: string): Promise<void> {
  fs.writeFileSync(file, ics)
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [filePath] })
  }, file)
}

async function load(page: Page, password: string): Promise<void> {
  await page.getByLabel('Benutzername').fill(LOGIN.username)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
}

test('loads the schedule from TraiNex and starts logged out the next time', async ({
  start,
  dir
}) => {
  const app = await start({ TRAINEX_BASE_URL: server.url })
  const page = await appWindow(app)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(server.requests.slice(0, 2)).toEqual(['GET ', 'POST start.cfm'])

  // A leftover session would let a wrong password through
  await load(page, 'falsch')
  await expect(page.getByText('Login fehlgeschlagen')).toBeVisible()

  const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  expect(windows).toBe(1)
  const log = fs.readFileSync(path.join(dir, 'profile', 'logs', 'trainex-sync.log'), 'utf-8')
  expect(log).toContain('sync:fetch-ok')
  for (const secret of [LOGIN.username, 'Geheim', 'falsch']) expect(log).not.toContain(secret)
})

/** Logs in to stay, which also switches the automatic refresh on. */
async function saveLogin(
  start: (env: Record<string, string>) => Promise<ElectronApplication>,
  env: Record<string, string>
): Promise<void> {
  const app = await start(env)
  const page = await appWindow(app)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByLabel(/Angemeldet bleiben/).check()
  await load(page, LOGIN.password)
  await expect(page.getByText(`Angemeldet als ${LOGIN.username}`)).toBeVisible()
  await app.close()
}

/** As if the schedule had been loaded a little more than two hours ago. */
function makeOld(dir: string): void {
  const then = new Date(Date.now() - 121 * 60_000)
  fs.utimesSync(path.join(dir, 'profile', 'cache', 'latest.ics'), then, then)
}

test('refreshes only an old schedule at the start, and keeps the chosen day, what is over and imported files', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const yesterday = calendar
    .replaceAll(today, dayKeyFromDate(addDays(now, -1)).replaceAll('-', ''))
    .replace('Raum 204', 'Raum 112')
  server.mode.calendar = `${yesterday}\r\n${calendar}`
  await saveLogin(start, env)

  const before = server.requests.length
  let app = await start(env)
  await (await appWindow(app)).waitForTimeout(1500) // long enough for a request that must not happen
  expect(server.requests.length).toBe(before)

  // An older copy of the schedule with a lesson more
  const sport = calendar.replace('Qualitätsprüfung', 'Hochschulsport').replace('Raum 204', 'Halle')
  await chooseFile(app, path.join(dir, 'Sport.ics'), `${sport}\r\n${calendar}`)
  let page = await appWindow(app)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Kalenderdateien' }).click()
  await page.getByRole('button', { name: 'ICS importieren' }).click()
  await expect(page.getByRole('main')).toContainText('2 Termine, heute importiert. Davon steht 1')
  await app.close()

  makeOld(dir)
  server.mode.calendar = calendar.replace('Raum 204', 'Raum 305')
  let answer = (): void => {}
  server.mode.delay = new Promise((resolve) => (answer = resolve))
  app = await start(env)
  page = await appWindow(app)
  // The old schedule can be used while the new one is on its way
  await expect(page.getByRole('button', { name: 'Lädt…' })).toBeVisible()
  await expect(page.locator('.agenda')).toContainText('Raum 204')
  await page.keyboard.press('ArrowLeft')
  const day = page.getByRole('heading', { level: 2 })
  const chosen = await day.innerText()

  answer()
  await expect(page.getByRole('button', { name: /^Stand \d\d:\d\d$/ })).toBeVisible()
  await expect(day).toHaveText(chosen)
  // TraiNex no longer delivers it
  await expect(page.locator('.agenda')).toContainText('Raum 112')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.agenda')).toContainText('nicht geladen')
  await page.keyboard.press('t')
  await expect(page.locator('.agenda')).toContainText('Raum 305')
  await expect(page.locator('.agenda')).toContainText('Aus „Sport“')
  await expect(page.locator('.lesson')).toHaveCount(2)
})

test('announces changes once, leads to them and keeps them at the lesson', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const inDays = (days: number): string => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('')
  }
  const lesson = (days: number, subject: string, room: string): string =>
    [
      'BEGIN:VEVENT',
      `SUMMARY:${subject} - ${room} - phwt_trainex`,
      `DTSTART:${inDays(days)}T081500`,
      `DTEND:${inDays(days)}T094500`,
      'END:VEVENT'
    ].join('\r\n')
  const plan = (...lessons: string[]): string =>
    ['BEGIN:VCALENDAR', ...lessons, 'END:VCALENDAR'].join('\r\n')
  const later = lesson(20, 'Statistik', 'Raum 9')

  server.mode.calendar = plan(lesson(3, 'Recht', 'Raum 1'), lesson(5, 'Mathe', 'Raum 2'), later)
  await saveLogin(start, env)

  // One message for both, a click leads to the first
  server.mode.calendar = plan(lesson(3, 'Recht', 'Raum 7'), later)
  let app = await start(env)
  let page = await appWindow(app)
  await page.keyboard.press('r')
  await expect(page.getByRole('alert')).toContainText('aktualisiert')
  expect(await notices(app)).toEqual(['2 Änderungen in den nächsten 7 Tagen'])
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await app.evaluate(() => (globalThis as unknown as WithNotices).notices[0].emit('click'))
  await expect(page.locator('.agenda')).toContainText('Raum 7 statt Raum 1')
  await app.close()

  // Loaded again without a change: still there, but no second message
  makeOld(dir)
  app = await start(env)
  page = await appWindow(app)
  await expect(page.getByRole('button', { name: /^Stand \d\d:\d\d$/ })).toBeVisible()
  await expect(page.locator('.agenda')).toContainText('Raum 7 statt Raum 1')
  const gone = page.locator('.week__lesson--cancelled')
  if (!(await gone.isVisible())) await page.getByRole('button', { name: 'Nächste Woche' }).click()
  await expect(gone).toContainText('Mathe')
  expect(await notices(app)).toEqual([])
})

type WithNotices = { notices: { title: string; emit: (event: string) => void }[] }

const notices = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => (globalThis as unknown as WithNotices).notices.map((n) => n.title))

test('goes on without its window if wanted, and ends with it otherwise', async ({ start }) => {
  const env = { TRAINEX_BASE_URL: server.url }
  await saveLogin(start, env)
  let app = await start(env)
  let page = await appWindow(app)
  const keepRunning = page.getByRole('switch', { name: 'Im Infobereich weiterlaufen' })

  // Asked when the messages are switched on, since they would end with the window
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 0, checkboxChecked: false })
  })
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Allgemein' }).click()
  await expect(keepRunning).not.toBeChecked()
  const messages = page.getByRole('switch', { name: 'Änderungen melden' })
  await messages.uncheck()
  await messages.check()
  await expect(keepRunning).toBeChecked()

  await closeWindow(app)
  await expect.poll(() => isShown(app)).toBe(false)
  server.mode.calendar = calendar.replace('Raum 204', 'Raum 305')
  expect(await trayMenu(app)).toEqual([
    expect.stringMatching(/^Stand: heute, \d\d:\d\d$/),
    'Öffnen',
    'Aktualisieren',
    'Beenden'
  ])
  await trayMenu(app, 'Aktualisieren')
  await expect.poll(() => notices(app)).toEqual(['Raum geändert'])

  // Opens like at a new start, but a minimized window stays where it was
  const agenda = page.locator('.agenda')
  await clickTray(app)
  await expect.poll(() => isShown(app)).toBe(true)
  await expect(agenda).toContainText('Raum 305 statt Raum 204')
  await page.keyboard.press('ArrowRight')
  await expect(agenda).toContainText('nicht geladen')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())
  await expect.poll(() => isShown(app)).toBe(false)
  await clickTray(app)
  await expect.poll(() => isShown(app)).toBe(true)
  await expect(agenda).toContainText('nicht geladen')
  await closeWindow(app)
  await clickTray(app)
  await expect(agenda).toContainText('Raum 305 statt Raum 204')
  let ended = app.waitForEvent('close')
  await trayMenu(app, 'Beenden').catch(() => {}) // may not answer any more
  await ended

  // Refused while nobody is looking: without a message it would seem that nothing changes
  server.mode.passwordChanged = true
  app = await start(env)
  page = await appWindow(app)
  await closeWindow(app)
  await trayMenu(app, 'Aktualisieren')
  await expect.poll(() => notices(app)).toEqual(['Stundenplan wird nicht mehr aktualisiert'])
  expect(await trayMenu(app)).not.toContain('Aktualisieren')

  await clickTray(app)
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByLabel('Benutzername')).toBeVisible()
  ended = app.waitForEvent('close')
  await closeWindow(app)
  await ended
})

type WithTray = { tray: { emit: (event: string) => boolean; menu: Electron.Menu } | null }

const clickTray = (app: ElectronApplication): Promise<boolean | undefined> =>
  app.evaluate(() => (globalThis as unknown as WithTray).tray?.emit('click'))

/** What can be chosen at the icon next to the clock, after choosing one if named. */
const trayMenu = (app: ElectronApplication, choose?: string): Promise<string[]> =>
  app.evaluate((_, choose) => {
    const { tray } = globalThis as unknown as WithTray
    if (!tray) throw new Error('No icon')
    tray.emit('right-click')
    const items = tray.menu.items.filter((item) => item.type !== 'separator')
    items.find((item) => item.label === choose)?.click()
    // The first line only informs
    return items.filter((item, i) => i === 0 || item.enabled).map((item) => item.label)
  }, choose)

const isShown = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))

/** Not page.close(), which would skip what the app does then. */
const closeWindow = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => {}) // may not answer any more

test('names maintenance', async ({ start }) => {
  const page = await appWindow(await start({ TRAINEX_BASE_URL: server.url }))
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  server.mode.maintenance = true
  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Wartung')
})

test('deletes everything personal on request, and keeps no second copy before', async ({
  start,
  dir
}) => {
  const app = await start({ TRAINEX_BASE_URL: server.url })
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  })
  const page = await appWindow(app)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()

  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(filesWith(dir, 'Raum 204')).toEqual(['latest.ics'])
  await chooseFile(app, path.join(dir, 'kurs.ics'), calendar.replace('Raum 204', 'Halle 7'))
  await page.getByRole('tab', { name: 'Kalenderdateien' }).click()
  await page.getByRole('button', { name: 'ICS importieren' }).click()
  await expect(page.getByRole('switch', { name: '„kurs“ anzeigen' })).toBeVisible()
  expect(filesWith(dir, 'Halle 7')).toEqual(['calendars.json', 'kurs.ics'])
  expect(filesWith(dir, LOGIN.username)).toEqual(['settings.json'])

  await page.getByRole('tab', { name: 'Lokale Daten' }).click()
  await page.getByRole('switch', { name: 'Fehlersuche' }).check()
  await page.getByRole('tab', { name: 'Konto' }).click()
  await load(page, LOGIN.password)
  await expect.poll(() => filesWith(dir, 'Raum 204')).toEqual(['last-sync.ics', 'latest.ics'])

  await page.getByRole('tab', { name: 'Lokale Daten' }).click()
  await page.getByRole('button', { name: 'Alle lokalen Daten löschen' }).click()
  await expect(page.getByRole('main')).toContainText('Stundenplan einrichten')
  expect(filesWith(dir, 'Raum 204')).toEqual([])
  // The file itself belongs to the user
  expect(filesWith(dir, 'Halle 7')).toEqual(['kurs.ics'])
  expect(filesWith(dir, LOGIN.username)).toEqual([])
  expect(filesWith(dir, 'sync:')).toEqual([])
})

test('says when the automatic refresh fails and does not repeat a refused password', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  await saveLogin(start, env)
  makeOld(dir)

  // TraiNex is down when the app starts: the old schedule stays, the button for it says why
  server.mode.maintenance = true
  let app = await start(env)
  let page = await appWindow(app)
  const age = page.locator('.btn--danger')
  await expect(age).toContainText('Stand')
  await expect(page.locator('.agenda')).toContainText('Qualitätsprüfung')
  await expect(page.locator('.notice')).toBeHidden()
  await age.click()
  const reason = page.getByRole('dialog')
  await expect(reason).toContainText('Wartung')
  await expect(reason).toContainText(/Stand von (heute|gestern)/)

  server.mode.maintenance = false
  await reason.getByRole('button', { name: 'Jetzt versuchen' }).click()
  await expect(age).toBeHidden()
  await expect(page.getByRole('button', { name: /^Stand/ })).toBeVisible()
  await app.close()

  // The password was changed: asked once, then never again, not even after a restart
  server.mode.passwordChanged = true
  makeOld(dir)
  app = await start(env)
  await expect((await appWindow(app)).locator('.notice')).toContainText('Login fehlgeschlagen')
  await app.close()
  const attempts = (): number => server.requests.filter((r) => r.startsWith('POST')).length
  const before = attempts()

  page = await appWindow(await start(env))
  await expect(page.locator('.notice')).toContainText('abgelehnt')
  await expect(page.locator('.notice')).toContainText('Zur Anmeldung')
  await page.waitForTimeout(1500) // long enough for an attempt that must not happen
  expect(attempts()).toBe(before)

  // Only a password that works takes its place
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
  const change = async (password: string): Promise<void> => {
    await page.getByLabel('Neues Passwort').fill(password)
    await page.getByRole('button', { name: 'Prüfen und speichern' }).click()
  }
  await change('auch falsch')
  await expect(page.getByRole('alert')).toContainText('Login fehlgeschlagen')
  await expect(page.getByRole('main')).toContainText('abgelehnt')
  server.mode.passwordChanged = false
  await change(LOGIN.password)
  await expect(page.getByRole('main')).toContainText('Verschlüsselt auf diesem PC')
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(page.locator('.notice')).toBeHidden()
})

test('a new profile gets from the login to today, and only once', async ({ start, dir }) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const saved = (): object =>
    JSON.parse(fs.readFileSync(path.join(dir, 'profile', 'settings.json'), 'utf-8'))
  const app = await start(env)
  let page = await appWindow(app)
  const stay = page.getByRole('switch', { name: 'Angemeldet bleiben' })
  await expect(stay).toBeDisabled()

  await load(page, 'falsch')
  await expect(page.getByRole('alert')).toContainText('Login fehlgeschlagen')
  await expect(stay).toBeDisabled()

  // Staying logged in is asked afterwards, without typing the password again
  await load(page, LOGIN.password)
  await expect(page.getByText(`Angemeldet als ${LOGIN.username}`)).toBeVisible()
  expect(saved()).not.toHaveProperty('encryptedPasswordBase64')
  await stay.check()
  await expect(stay).toBeChecked()
  expect(saved()).toHaveProperty('encryptedPasswordBase64')

  // Keys of the planner do nothing yet
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button', { name: 'Zum Stundenplan' }).click()
  await expect(page.locator('.agenda')).toContainText('Heute')
  await expect(page.locator('.agenda')).toContainText('Raum 204')
  await app.close()

  page = await appWindow(await start(env))
  await expect(page.locator('.agenda')).toContainText('Raum 204')
  await page.getByRole('button', { name: /^Stand/ }).click()
  await expect(page.getByRole('alert')).toContainText('erfolgreich aktualisiert')
})

test('stays logged in only on request, and forgets the password on logging out', async ({
  start,
  dir
}) => {
  const saved = (): { encryptedPasswordBase64?: string; autoRefreshEnabled: boolean } =>
    JSON.parse(fs.readFileSync(path.join(dir, 'profile', 'settings.json'), 'utf-8'))

  const page = await appWindow(await start({ TRAINEX_BASE_URL: server.url }))
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await load(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(saved().encryptedPasswordBase64).toBeUndefined()

  // A refused password is not kept either
  await page.getByLabel(/Angemeldet bleiben/).check()
  await load(page, 'falsch')
  await expect(page.getByText('Login fehlgeschlagen')).toBeVisible()
  expect(saved().encryptedPasswordBase64).toBeUndefined()

  await load(page, LOGIN.password)
  await expect(page.getByText('Angemeldet als')).toBeVisible()
  expect(saved()).toMatchObject({
    encryptedPasswordBase64: expect.any(String),
    autoRefreshEnabled: true
  })

  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByLabel('Benutzername')).toHaveValue(LOGIN.username)
  expect(saved().encryptedPasswordBase64).toBeUndefined()
  expect(saved().autoRefreshEnabled).toBe(false)
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(page.locator('.agenda')).toContainText('Raum 204')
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
