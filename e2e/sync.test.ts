import fs from 'fs'
import path from 'path'
import type { ElectronApplication, Locator, Page } from 'playwright/test'
import {
  appWindow,
  calendar,
  chooseFile,
  expect,
  inDays,
  lesson,
  openSettings,
  test,
  view
} from './testApp'
import { LOGIN, startTrainexServer, type TrainexServer } from './trainexServer'

const todayIn = (title: string): string => lesson(inDays(0), title, '0815-2359')

let server: TrainexServer
test.beforeEach(async () => {
  server = await startTrainexServer(calendar(todayIn('Qualitätsprüfung - Raum 204')))
})
test.afterEach(() => server.close())

async function signIn(page: Page, password: string): Promise<void> {
  await page.getByLabel('Benutzername').fill(LOGIN.username)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
}

async function saveLogin(
  start: (env: Record<string, string>) => Promise<ElectronApplication>,
  env: Record<string, string>
): Promise<void> {
  const app = await start(env)
  const page = await appWindow(app)
  await openSettings(page, 'Konto')
  await page.getByLabel(/Angemeldet bleiben/).check()
  await signIn(page, LOGIN.password)
  await expect(page.getByText(`Angemeldet als ${LOGIN.username}`)).toBeVisible()
  await app.close()
}

function keepRunning(dir: string): void {
  const file = path.join(dir, 'profile', 'settings.json')
  const settings = JSON.parse(fs.readFileSync(file, 'utf-8'))
  fs.writeFileSync(file, JSON.stringify({ ...settings, keepRunning: true }))
}

function makeOld(dir: string): void {
  const then = new Date(Date.now() - 121 * 60_000)
  fs.utimesSync(path.join(dir, 'profile', 'cache', 'latest.ics'), then, then)
}

test('refreshes only an old schedule at the start, and keeps the chosen day, what is over and imported files', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const yesterday = lesson(inDays(-1), 'Qualitätsprüfung - Raum 112', '0815-2359')
  const today = todayIn('Qualitätsprüfung - Raum 204')
  server.mode.calendar = calendar(yesterday, today)
  await saveLogin(start, env)

  const before = server.requests.length
  let app = await start(env)
  await (await appWindow(app)).waitForTimeout(1500)
  expect(server.requests.length).toBe(before)

  const sport = calendar(todayIn('Hochschulsport - Halle'), today)
  await chooseFile(app, path.join(dir, 'Sport.ics'), sport)
  let page = await appWindow(app)
  await openSettings(page, 'Kalender')
  await page.getByRole('button', { name: 'ICS importieren' }).click()
  await expect(page.getByRole('main')).toContainText('2 Termine, heute importiert. 1 davon ist')
  await app.close()

  makeOld(dir)
  server.mode.calendar = calendar(todayIn('Qualitätsprüfung - Raum 305'))
  let answer = (): void => {}
  server.mode.delay = new Promise((resolve) => (answer = resolve))
  app = await start(env)
  page = await appWindow(app)
  await expect(page.getByRole('button', { name: 'Lädt…' })).toBeVisible()
  await expect(view(page, 'Tag')).toContainText('Raum 204')
  await page.keyboard.press('ArrowLeft')
  const day = page.getByRole('heading', { level: 2 })
  const chosen = await day.innerText()

  answer()
  await expect(page.getByRole('button', { name: /^Stand \d\d:\d\d$/ })).toBeVisible()
  await expect(day).toHaveText(chosen)
  await expect(view(page, 'Tag')).toContainText('Raum 112')
  await page.keyboard.press('ArrowLeft')
  await expect(view(page, 'Tag')).toContainText('keine Daten')
  await page.keyboard.press('t')
  await expect(view(page, 'Tag')).toContainText('Raum 305')
  await expect(view(page, 'Tag')).toContainText('Aus „Sport“')
  await expect(view(page, 'Tag').getByRole('listitem')).toHaveCount(2)
})

test('announces changes once, leads to them and keeps them at the lesson', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const later = lesson(inDays(20), 'Statistik - Raum 9')
  server.mode.calendar = calendar(
    lesson(inDays(3), 'Recht - Raum 1'),
    lesson(inDays(5), 'Mathe - Raum 2'),
    later
  )
  await saveLogin(start, env)
  keepRunning(dir)
  server.mode.calendar = calendar(lesson(inDays(3), 'Recht - Raum 7'), later)
  let app = await start(env)
  let page = await appWindow(app)
  await page.keyboard.press('r')
  await expect(page.getByRole('alert')).toContainText('aktualisiert')
  expect(await notices(app)).toEqual(['2 Änderungen in den nächsten 7 Tagen'])
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  const clickNotice = (): Promise<unknown> =>
    app.evaluate(() => (globalThis as unknown as WithNotices).notices[0].emit('click'))
  await clickNotice()
  await expect(view(page, 'Tag')).toContainText('Raum 7 statt Raum 1')

  await closeWindow(app)
  await expect.poll(() => windows(app)).toBe(0)
  await clickNotice()
  page = await appWindow(app)
  await expect(view(page, 'Tag')).toContainText('Raum 7 statt Raum 1')
  await app.close()

  makeOld(dir)
  app = await start(env)
  page = await appWindow(app)
  await expect(page.getByRole('button', { name: /^Stand \d\d:\d\d$/ })).toBeVisible()
  await expect(view(page, 'Tag')).toContainText('Raum 7 statt Raum 1')
  const gone = view(page, 'Woche').getByRole('button', { name: /abgesagt/ })
  if (!(await gone.isVisible())) await page.getByRole('button', { name: 'Nächste Woche' }).click()
  await expect(gone).toContainText('Mathe')
  expect(await notices(app)).toEqual([])
})

type WithNotices = { notices: { title: string; emit: (event: string) => void }[] }

const notices = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => (globalThis as unknown as WithNotices).notices.map((n) => n.title))

test('goes on without its window and opens again where it was', async ({ start }) => {
  const env = { TRAINEX_BASE_URL: server.url }
  await saveLogin(start, env)
  const app = await start(env)
  let page = await appWindow(app)

  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 0, checkboxChecked: false })
  })
  await openSettings(page, 'Benachrichtigungen')
  const inTray = page.getByRole('switch', { name: 'Im Infobereich weiterlaufen' })
  await expect(inTray).not.toBeChecked()
  const messages = page.getByRole('switch', { name: 'Bei Änderungen' })
  await messages.uncheck()
  await messages.check()
  await expect(inTray).toBeChecked()

  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await page.getByRole('radio', { name: 'Monat' }).click()

  await closeWindow(app)
  await expect.poll(() => windows(app)).toBe(0)
  server.mode.calendar = calendar(todayIn('Qualitätsprüfung - Raum 305'))
  expect(await trayMenu(app)).toEqual([
    expect.stringMatching(/^Stand: heute, \d\d:\d\d$/),
    'Öffnen',
    'Aktualisieren',
    'Beenden'
  ])
  await trayMenu(app, 'Aktualisieren')
  await expect.poll(() => notices(app)).toEqual(['Raum geändert'])
  await expect.poll(() => windows(app)).toBe(0)
  expect(await trayMenu(app)).not.toContain('Aktualisieren')

  const month = (): Locator => page.getByRole('radio', { name: 'Monat' })
  let agenda = view(page, 'Tag')
  const open = async (how: () => Promise<unknown>): Promise<void> => {
    await how()
    page = await appWindow(app)
    agenda = view(page, 'Tag')
  }
  await clickTray(app)
  const glance = (): Page | undefined =>
    app.windows().find((shown) => shown.url().endsWith('/glance.html'))
  await expect.poll(glance).toBeTruthy()
  await expect(glance()!.getByRole('main')).toContainText(/^Heute.*Raum 305/)
  await expect.poll(() => isShown(app)).toBe(true)
  await open(() => glance()!.getByRole('button', { name: 'Öffnen' }).click())
  expect(await windows(app)).toBe(1)
  await expect(agenda).toContainText('Raum 305 statt Raum 204')
  await expect(month()).toBeChecked()
  await page.keyboard.press('r')
  await expect(page.getByRole('alert')).toContainText('Bitte warte noch zwei Minuten')
  await page.keyboard.press('ArrowRight')
  await expect(agenda).toContainText('keine Daten')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())
  await expect.poll(() => isShown(app)).toBe(false)
  await doubleClickTray(app)
  await expect.poll(() => isShown(app)).toBe(true)
  await expect(agenda).toContainText('keine Daten')
  await closeWindow(app)
  await open(() => doubleClickTray(app))
  expect(await windows(app)).toBe(1)
  await expect(agenda).toContainText('Raum 305 statt Raum 204')
  const ended = app.waitForEvent('close')
  await trayMenu(app, 'Beenden').catch(() => {})
  await ended

  page = await appWindow(await start(env))
  await expect(month()).toBeChecked()
})

test('says without its window that the password is refused, and ends with it once logged out', async ({
  start,
  dir
}) => {
  const env = { TRAINEX_BASE_URL: server.url }
  await saveLogin(start, env)
  keepRunning(dir)
  server.mode.passwordChanged = true
  const app = await start(env)
  await appWindow(app)
  await closeWindow(app)
  await trayMenu(app, 'Aktualisieren')
  await expect.poll(() => notices(app)).toEqual(['Stundenplan wird nicht mehr aktualisiert'])
  expect(await trayMenu(app)).not.toContain('Aktualisieren')

  await clickTray(app)
  const page = await appWindow(app)
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByLabel('Benutzername')).toBeVisible()
  const ended = app.waitForEvent('close')
  await closeWindow(app)
  await ended
})

type WithTray = { tray: { emit: (event: string) => boolean; menu: Electron.Menu } | null }

const clickTray = (app: ElectronApplication): Promise<boolean | undefined> =>
  app.evaluate(() => (globalThis as unknown as WithTray).tray?.emit('click'))

async function doubleClickTray(app: ElectronApplication): Promise<void> {
  await clickTray(app)
  await app.evaluate(() => (globalThis as unknown as WithTray).tray?.emit('double-click'))
}

const trayMenu = (app: ElectronApplication, choose?: string): Promise<string[]> =>
  app.evaluate((_, choose) => {
    const { tray } = globalThis as unknown as WithTray
    if (!tray) throw new Error('No icon')
    tray.emit('right-click')
    const items = tray.menu.items.filter((item) => item.type !== 'separator')
    items.find((item) => item.label === choose)?.click()
    return items.filter((item, i) => i === 0 || item.enabled).map((item) => item.label)
  }, choose)

const isShown = (app: ElectronApplication): Promise<boolean> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))

const windows = (app: ElectronApplication): Promise<number> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)

const closeWindow = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => {})

test('deletes everything personal on request, and keeps no second copy before', async ({
  start,
  dir
}) => {
  const app = await start({ TRAINEX_BASE_URL: server.url })
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  })
  const page = await appWindow(app)
  await openSettings(page, 'Konto')

  await signIn(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(filesWith(dir, 'Raum 204')).toEqual(['latest.ics'])
  await chooseFile(app, path.join(dir, 'kurs.ics'), calendar(todayIn('Sport - Halle 7')))
  await page.getByRole('tab', { name: 'Kalender' }).click()
  await page.getByRole('button', { name: 'ICS importieren' }).click()
  await expect(page.getByRole('switch', { name: '„kurs“ anzeigen' })).toBeVisible()
  expect(filesWith(dir, 'Halle 7')).toEqual(['calendars.json', 'kurs.ics'])
  expect(filesWith(dir, LOGIN.username)).toEqual(['settings.json'])

  const task = { subject: 'Recht', text: 'Blatt 3', from: '2027-01-11' }
  await page.evaluate(`window.api.addTask(${JSON.stringify(task)})`)
  expect(filesWith(dir, 'Blatt 3')).toEqual(['tasks.json'])

  await page.getByRole('tab', { name: 'Daten' }).click()
  await page.getByRole('switch', { name: 'Fehlersuche' }).check()
  await page.getByRole('tab', { name: 'Konto' }).click()
  await signIn(page, LOGIN.password)
  await expect.poll(() => filesWith(dir, 'Raum 204')).toEqual(['last-sync.ics', 'latest.ics'])

  await page.getByRole('tab', { name: 'Daten' }).click()
  await page.getByRole('button', { name: 'Alle lokalen Daten löschen' }).click()
  await expect(page.getByRole('main')).toContainText('Stundenplan einrichten')
  expect(filesWith(dir, 'Raum 204')).toEqual([])
  expect(filesWith(dir, 'Halle 7')).toEqual(['kurs.ics'])
  expect(filesWith(dir, 'Blatt 3')).toEqual([])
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

  server.mode.maintenance = true
  let app = await start(env)
  let page = await appWindow(app)
  const age = page.getByRole('button', { name: /^Aktualisierung fehlgeschlagen/ })
  await expect(age).toContainText('Stand')
  await openSettings(page, 'Konto')
  await expect(age).toBeVisible()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(view(page, 'Tag')).toContainText('Qualitätsprüfung')
  await expect(page.getByRole('status')).toBeHidden()
  await age.click()
  const reason = page.getByRole('dialog')
  await expect(reason).toContainText('Wartung')
  await expect(reason).toContainText(/Zuletzt aktualisiert: (heute|gestern)/)

  server.mode.maintenance = false
  await reason.getByRole('button', { name: 'Erneut versuchen' }).click()
  await expect(age).toBeHidden()
  const settled = page.getByRole('button', { name: /^Stand/ })
  await expect(settled).toBeVisible()
  await openSettings(page, 'Konto')
  await expect(settled).toBeHidden()
  await app.close()

  server.mode.passwordChanged = true
  makeOld(dir)
  app = await start(env)
  await expect((await appWindow(app)).getByRole('status')).toContainText('Anmeldung fehlgeschlagen')
  await app.close()
  const attempts = (): number => server.requests.filter((r) => r.startsWith('POST')).length
  const before = attempts()

  page = await appWindow(await start(env))
  await expect(page.getByRole('status')).toContainText('abgelehnt')
  await expect(page.getByRole('status')).toContainText('Zur Anmeldung')
  await page.waitForTimeout(1500)
  expect(attempts()).toBe(before)

  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
  const change = async (password: string): Promise<void> => {
    await page.getByLabel('Neues Passwort').fill(password)
    await page.getByRole('button', { name: 'Prüfen und speichern' }).click()
  }
  await change('auch falsch')
  await expect(page.getByRole('alert')).toContainText('Anmeldung fehlgeschlagen')
  await expect(page.getByRole('main')).toContainText('abgelehnt')
  server.mode.passwordChanged = false
  await change(LOGIN.password)
  await expect(page.getByRole('main')).toContainText('Verschlüsselt auf diesem PC')
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(page.getByRole('status')).toBeHidden()
})

test('a new profile gets from the login to today, and only once', async ({ start, dir }) => {
  const env = { TRAINEX_BASE_URL: server.url }
  const saved = (): object =>
    JSON.parse(fs.readFileSync(path.join(dir, 'profile', 'settings.json'), 'utf-8'))
  const app = await start(env)
  let page = await appWindow(app)
  const stay = page.getByRole('switch', { name: 'Angemeldet bleiben' })
  await expect(stay).toBeDisabled()

  await signIn(page, 'falsch')
  await expect(page.getByRole('alert')).toContainText('Anmeldung fehlgeschlagen')
  await expect(stay).toBeDisabled()

  await signIn(page, LOGIN.password)
  await expect(page.getByText(`Angemeldet als ${LOGIN.username}`)).toBeVisible()
  expect(saved()).not.toHaveProperty('encryptedPasswordBase64')
  await stay.check()
  await expect(stay).toBeChecked()
  expect(saved()).toHaveProperty('encryptedPasswordBase64')

  await page.keyboard.press('ArrowRight')
  await page.getByRole('button', { name: 'Zum Stundenplan' }).click()
  await expect(view(page, 'Tag')).toContainText('Heute')
  await expect(view(page, 'Tag')).toContainText('Raum 204')
  await app.close()

  page = await appWindow(await start(env))
  await expect(view(page, 'Tag')).toContainText('Raum 204')
  await page.getByRole('button', { name: /^Stand/ }).click()
  await expect(page.getByRole('alert')).toContainText('Stundenplan aktualisiert')
})

test('stays logged in only on request, and keeps the login out of the log', async ({
  start,
  dir
}) => {
  const saved = (): { encryptedPasswordBase64?: string } =>
    JSON.parse(fs.readFileSync(path.join(dir, 'profile', 'settings.json'), 'utf-8'))

  const page = await appWindow(await start({ TRAINEX_BASE_URL: server.url }))
  await openSettings(page, 'Konto')
  await signIn(page, LOGIN.password)
  await expect(page.getByRole('alert')).toContainText('Stundenplan geladen')
  expect(saved().encryptedPasswordBase64).toBeUndefined()

  await page.getByLabel(/Angemeldet bleiben/).check()
  await signIn(page, 'falsch')
  await expect(page.getByText('Anmeldung fehlgeschlagen')).toBeVisible()
  expect(saved().encryptedPasswordBase64).toBeUndefined()

  await signIn(page, LOGIN.password)
  await expect(page.getByText('Angemeldet als')).toBeVisible()
  expect(saved().encryptedPasswordBase64).toEqual(expect.any(String))

  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByLabel('Benutzername')).toHaveValue(LOGIN.username)
  expect(saved().encryptedPasswordBase64).toBeUndefined()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(view(page, 'Tag')).toContainText('Raum 204')

  const log = fs.readFileSync(path.join(dir, 'profile', 'logs', 'trainex-sync.log'), 'utf-8')
  expect(log).toContain('sync:fetch-ok')
  for (const secret of [LOGIN.username, 'Geheim', 'falsch']) expect(log).not.toContain(secret)
})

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
        return false
      }
    })
    .map((entry) => entry.name)
    .sort()
}
