import { spawn } from 'child_process'
import { once } from 'events'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import type { Locator, Page } from 'playwright/test'
import { addDays, formatDayAndMonth } from '../src/shared/date'
import {
  appWindow,
  calendar,
  chooseFile,
  expect,
  inDays,
  lesson,
  mainScript,
  openSettings,
  savePlan,
  test,
  view
} from './testApp'

test('a small window browses the days and opens again as it was, with the saved plan', async ({
  start,
  dir
}) => {
  const [yesterday, today, free, off, later] = [-1, 0, 1, 2, 3].map(inDays)
  const plan = calendar(
    lesson(yesterday, 'Rechnungswesen - Raum 112'),
    lesson(today, 'Qualitätsprüfung - Raum 204'),
    lesson(off, 'Datenbanken - Labor 1', '0815-0945', 'STATUS:CANCELLED'),
    lesson(later, 'Statistik - Raum 9')
  )
  const first = await start()
  await chooseFile(first, path.join(dir, 'stundenplan.ics'), plan)

  let page = await appWindow(first)
  const place = { x: 60, y: 40, width: 700, height: 520 }
  await first.evaluate(
    ({ BrowserWindow }, p) => BrowserWindow.getAllWindows()[0].setBounds(p),
    place
  )
  await page.getByRole('button', { name: 'Nur eine Kalenderdatei öffnen' }).click()
  const agenda = view(page, 'Tag')
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toContainText(formatDayAndMonth(today))
  await expect(agenda).toContainText('Qualitätsprüfung')
  await expect(agenda).toContainText('Raum 204')

  await page.getByRole('button', { name: 'Nächster Tag' }).click()
  await expect(title).toContainText(formatDayAndMonth(free))
  await expect(agenda).toContainText('Keine Termine')
  await expect(agenda).toContainText('um 08:15 Uhr mit Statistik in Raum 9')
  await page.getByRole('button', { name: `Zum ${formatDayAndMonth(later)}` }).click()
  await expect(title).toContainText(formatDayAndMonth(later))
  await expect(agenda).toContainText('Statistik')
  await page.getByRole('button', { name: 'Vorheriger Tag' }).click()
  await expect(title).toContainText(formatDayAndMonth(off))
  await expect(agenda).toContainText('Datenbanken')
  await expect(agenda).toContainText('Abgesagt')
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await expect(title).toContainText(formatDayAndMonth(today))

  await first.close()
  const second = await start()
  page = await appWindow(second)
  const bounds = await second.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].getBounds()
  )
  expect(bounds).toEqual(place)
  const countWindows = (): Promise<number> =>
    second.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows().length)
  await expect.poll(countWindows, 'the start window has gone').toBe(1)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(formatDayAndMonth(today))
  await expect(view(page, 'Tag')).toContainText('Qualitätsprüfung')

  await openSettings(page, 'Kalender')
  await page.getByRole('switch', { name: '„stundenplan“ anzeigen' }).uncheck()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(page.getByRole('main')).toContainText('ausgeblendet')
  await second.close()
  page = await appWindow(await start())
  await page.getByRole('button', { name: 'Zu den Kalendern' }).click()
  await page.getByRole('button', { name: '„stundenplan“ entfernen' }).click()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Stundenplan einrichten' })).toBeVisible()
})

test('a second start brings the open window back instead of opening another one', async ({
  start,
  testEnv
}) => {
  const first = await start()
  await appWindow(first)
  await first.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())

  const electron = await first.evaluate(() => process.execPath)
  const [code] = await once(
    spawn(electron, [mainScript], { env: testEnv, timeout: 15_000 }),
    'exit'
  )

  expect(code).toBe(0)
  await expect
    .poll(() =>
      first.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().map((w) => (w.isMinimized() ? 'minimized' : 'open'))
      )
    )
    .toEqual(['open'])
})

test('look and animations follow the settings, at once and after a restart', async ({ start }) => {
  const background = (page: Page): Promise<string> =>
    page.evaluate(`getComputedStyle(document.body).backgroundColor`)
  const [white, navy] = ['rgb(255, 255, 255)', 'rgb(15, 26, 38)']

  const app = await start()
  let page = await appWindow(app)
  await page.emulateMedia({ colorScheme: null, reducedMotion: 'reduce' })
  await openSettings(page, 'Allgemein')
  await page.getByRole('radio', { name: 'Hell' }).click()
  await expect.poll(() => background(page)).toBe(white)
  await page.getByRole('radio', { name: 'Dunkel' }).click()
  await expect.poll(() => background(page)).toBe(navy)

  const animations = page.getByRole('switch', { name: 'Animationen' })
  const tempo = (): Promise<string> =>
    page
      .getByRole('radio', { name: 'Hell' })
      .locator('..')
      .evaluate((choice) => getComputedStyle(choice, '::before').transitionDuration)
  expect(await tempo(), 'whatever Windows says').not.toBe('0s')
  await animations.uncheck()
  await expect.poll(tempo).toBe('0s')
  await app.close()

  page = await appWindow(await start())
  await expect.poll(() => background(page)).toBe(navy)
  await openSettings(page, 'Allgemein')
  await expect(page.getByRole('switch', { name: 'Animationen' })).not.toBeChecked()
})

test('the font and the licenses are built in', async ({ start }) => {
  const page = await appWindow(await start())
  expect(await page.evaluate(`document.fonts.load('600 14px Inter').then((f) => f.length)`)).toBe(1)

  await openSettings(page, 'Über')
  await page.getByRole('button', { name: 'Lizenzen anzeigen' }).click()
  const license = page.getByRole('dialog').getByRole('group').filter({ hasText: 'ical.js' })
  await license.locator('summary').click()
  await expect(license.getByText('Mozilla Public License')).toBeVisible()
})

test('help leads to GitHub and to the mail program', async ({ start }) => {
  const electronApp = await start()
  const page = await appWindow(electronApp)
  const version = await electronApp.evaluate(({ app, shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
    return app.getVersion()
  })

  await openSettings(page, 'Über')
  await page.getByRole('link', { name: '@' }).click()
  await page.getByRole('button', { name: 'GitHub' }).click()
  await page.getByRole('button', { name: 'Fehler melden' }).click()

  const project = 'https://github.com/Lp04-Bruno/trainex-desktop'
  await expect
    .poll(() => electronApp.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual([
      'mailto:l.preusker@stud.phwt.de',
      project,
      expect.stringMatching(
        `^${project}/issues/new\\?template=1-fehler.yml&version=${version}&windows=Windows\\+1[01]$`
      )
    ])
})

test('a message stays while the mouse is on it and can be closed', async ({ start }) => {
  const page = await appWindow(await start())
  await page.clock.install()
  await openSettings(page, 'Daten')
  const showLog = page.getByRole('button', { name: 'Log anzeigen' })
  const message = page.getByRole('alert')

  await showLog.click()
  await message.hover()
  await page.clock.runFor(60_000)
  await expect(message).toBeVisible()
  await showLog.hover()
  await page.clock.runFor(5_000)
  await expect(message).toHaveCount(0)

  await showLog.click()
  await page.getByRole('button', { name: 'Meldung schließen' }).click()
  await page.clock.runFor(1_000)
  await expect(message).toHaveCount(0)

  await showLog.click()
  await page.keyboard.press('Escape')
  await page.clock.runFor(1_000)
  await expect(message).toHaveCount(0)
})

test('everything works without a mouse, and shortcuts stay out of the way of typing', async ({
  start,
  testEnv
}) => {
  const [today, tomorrow] = [0, 1].map(inDays)
  savePlan(
    testEnv,
    lesson(today, 'Statistik - Raum 9', '0815-0945', 'DESCRIPTION:Bitte Laptop mitbringen')
  )
  const page = await appWindow(await start())
  const { keyboard } = page
  const day = page.getByRole('heading', { level: 2 })
  const tabTo = async (name: string): Promise<void> => {
    const target = page.getByRole('button', { name, exact: true })
    for (let i = 0; i < 20; i++) {
      await keyboard.press('Tab')
      if (await target.evaluate((element) => element.matches(':focus-visible'))) return
    }
    throw new Error(`Tab does not reach "${name}"`)
  }

  await keyboard.press('ArrowRight')
  await expect(day).toContainText(formatDayAndMonth(tomorrow))
  await keyboard.press('t')
  await expect(day).toContainText(formatDayAndMonth(today))
  await tabTo('Statistik')
  await keyboard.press('Enter')
  await expect(page.getByText('Bitte Laptop mitbringen')).toBeVisible()

  await keyboard.press('r')
  await expect(page.getByRole('dialog')).toContainText('musst du angemeldet sein')
  await page.getByRole('button', { name: 'Zur Anmeldung' }).press('Enter')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen')
  await expect(page.getByRole('main')).toBeFocused()
  await keyboard.press('Tab')
  await keyboard.press('Tab')
  await keyboard.type('tr')
  await keyboard.press('ArrowLeft')
  await keyboard.type('r')
  await expect(page.getByLabel('Benutzername')).toHaveValue('trr')

  await page.getByRole('button', { name: 'Zum Plan' }).press('Enter')
  await expect(day).toContainText(formatDayAndMonth(today))
  await expect(page.getByRole('main')).toBeFocused()
})

test('invalid requests and dropped files do not get through', async ({ start, dir }) => {
  const file = path.join(dir, 'fremd.html')
  fs.writeFileSync(file, '<h1>Fremde Seite</h1>')
  const electronApp = await start()
  const page = await appWindow(electronApp)
  await expect(page.getByRole('main')).toBeVisible()

  await electronApp.evaluate(({ dialog }) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: true, filePath: '' })
  })
  for (const request of [
    `exportSchedule('exe')`,
    `changeSettings({ username: 'fremd' })`,
    `openLink('https://example.test')`
  ]) {
    await expect(page.evaluate(`window.api.${request}`), request).rejects.toThrow('invalid')
  }

  await page.evaluate(`location.href = ${JSON.stringify(pathToFileURL(file).href)}`)
  expect(await page.evaluate(`window.open('about:blank')`)).toBeNull()

  const shown = await electronApp.evaluate(async ({ BrowserWindow }) => {
    const { webContents } = BrowserWindow.getAllWindows()[0]
    return {
      url: webContents.getURL(),
      main: await webContents.executeJavaScript(`Boolean(document.querySelector('main'))`)
    }
  })
  expect(shown).toEqual({ url: expect.stringContaining('/out/renderer/index.html'), main: true })
})

test('everything in the title bar stays clear of the window buttons, down to the smallest window', async ({
  start,
  testEnv
}) => {
  const old = inDays(-9)
  const cache = savePlan(testEnv, lesson(new Date(old.getFullYear() - 1, 11, 31), 'Test'))
  fs.utimesSync(cache, old, old)
  fs.writeFileSync(
    path.join(testEnv.TRAINEX_TEST_PROFILE, 'settings.json'),
    JSON.stringify({ version: 1, username: 'test', loginRejected: true, lastVersion: '99.0.0' })
  )

  const app = await start()
  const page = await appWindow(app)
  await expect(page.getByRole('button', { name: /^Aktualisierung fehlgeschlagen/ })).toBeVisible()
  for (const width of [1100, 1041, 1040, 760, 759, 100]) {
    await app.evaluate(
      ({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 500),
      width
    )
    const expected = Math.max(width, 640)
    await expect.poll(() => page.evaluate('innerWidth')).toBe(expected)
    for (const period of ['Monat', 'Woche']) {
      await page.getByRole('radio', { name: period }).click()
      const faults = await page.evaluate(TITLE_BAR_FAULTS)
      expect(faults, `${expected} pixels wide, ${period}`).toEqual([])
    }
  }
})

const TITLE_BAR_FAULTS = `(() => {
  const free = navigator.windowControlsOverlay.getTitlebarAreaRect()
  const items = [...document.querySelectorAll('header h1, header button')]
    .filter((item) => item.getClientRects().length > 0)
  const faults = free.width > 0 && free.width < innerWidth ? [] : ['no window buttons']
  let end = 0
  for (const item of items) {
    const { left, right, top, bottom } = item.getBoundingClientRect()
    const name = item.textContent || item.ariaLabel
    if (left < end || right > free.right || top < 0 || bottom > 48) faults.push(name)
    if (item.scrollWidth > item.clientWidth) faults.push('cut off: ' + name)
    end = right
  }
  return faults
})()`

test('day and week stand side by side, with every name in full down to the smallest window', async ({
  start,
  testEnv
}) => {
  const today = inDays(0)
  const monday = addDays(today, -((today.getDay() + 6) % 7))
  const day = (i: number): Date => addDays(monday, i)
  const long = 'Betriebswirtschaftslehre und Personalwesen 2 - SEM 1.12'
  const exam = 'Automatisierungstechnik I/Klausur - SEM 1.12'
  savePlan(
    testEnv,
    lesson(day(0), long),
    lesson(day(0), 'Projekttag - SEM 1.12', '0900-1900'),
    lesson(day(1), long, '1000-1130'),
    lesson(day(1), 'Wirtschaftsenglisch - SEM 1.12', '1030-1200'),
    lesson(day(2), 'Kurztest - SEM 1.12', '0815-0900'),
    lesson(day(3), exam, '0815-0945', `DESCRIPTION:${exam} (Leiter/-in: Kim Muster)`),
    lesson(day(5), 'Blockseminar - SEM 1.12'),
    lesson(day(9), 'Statistik - SEM 1.12')
  )

  const app = await start()
  const page = await appWindow(app)
  const week = view(page, 'Woche')
  const days = week.locator('button[aria-pressed]')
  const lessons = week.getByRole('button', { name: /\d\d:\d\d bis \d\d:\d\d/ })
  await expect(days).toHaveCount(6)
  await expect(week.getByText('frei', { exact: true })).toHaveCount(1)
  await expect(lessons.filter({ hasText: 'Projekttag' })).toContainText('09:00–19:00')
  await expect(week.getByRole('time').last()).toHaveText('10')
  await expect(lessons.filter({ hasText: 'Kim Muster' })).toContainText('Klausur')

  const agenda = view(page, 'Tag')
  await lessons.filter({ hasText: 'Wirtschaftsenglisch' }).click()
  await expect(agenda).toContainText('Wirtschaftsenglisch')
  await expect(week.getByRole('button', { pressed: true })).toContainText(String(day(1).getDate()))

  const opened = agenda.getByRole('heading', { level: 2 })
  const next = page.getByRole('button', { name: 'Nächste Woche' })
  const place = await next.boundingBox()
  await next.click()
  expect(await next.boundingBox()).toEqual(place)
  await expect(opened).toContainText(formatDayAndMonth(day(9)))
  await page.getByRole('button', { name: 'Vorherige Woche' }).click()
  await expect(opened).toContainText(formatDayAndMonth(today.getDay() === 0 ? monday : today))

  for (const width of [1100, 760, 640]) {
    await app.evaluate(
      ({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 500),
      width
    )
    await expect.poll(() => page.evaluate('innerWidth')).toBe(width)
    if (width === 640) await page.getByRole('radio', { name: 'Woche' }).click()
    await expect(lessons).toHaveCount(7)
    expect(await page.evaluate(WEEK_FAULTS), `${width} pixels wide`).toEqual([])
  }

  await expect(agenda).toBeHidden()
  await days.nth(1).click()
  await expect(agenda).toContainText('Wirtschaftsenglisch')
  await expect(week).toBeHidden()
})

test('the next exams stand below the day, lead there and can be switched off', async ({
  start,
  testEnv
}) => {
  savePlan(
    testEnv,
    lesson(inDays(2), 'Recht - Raum 9'),
    lesson(inDays(1), 'Statistik/Klausur - Raum 204'),
    lesson(inDays(5), 'Recht/Klausur - Raum 112')
  )
  const page = await appWindow(await start())
  const exams = page.getByRole('region', { name: 'Nächste Klausuren' })
  await expect(exams.getByRole('button')).toHaveText([
    'Statistikmorgen, 08:15Raum 204',
    'Rechtin 5 Tagennoch 1 Termin'
  ])

  await exams.getByRole('button', { name: 'Recht' }).click()
  await expect(view(page, 'Tag')).toContainText('Raum 112')

  await openSettings(page, 'Allgemein')
  await page.getByRole('switch', { name: 'Nächste Klausuren' }).uncheck()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(view(page, 'Tag')).toContainText('Raum 112')
  await expect(exams).toHaveCount(0)
})

test('a subject keeps its own name and colour everywhere, until they are reset', async ({
  start,
  testEnv
}) => {
  savePlan(testEnv, lesson(inDays(0), 'Mathematik II - Raum 204', '0815-2359'))
  let app = await start()
  let page = await appWindow(app)
  const agenda = (): Locator => view(page, 'Tag').getByRole('listitem')
  const edit = (name: string): Locator =>
    page.getByRole('button', { name: `Name und Farbe von ${name}` })

  await view(page, 'Woche').getByText('Mathematik II').click({ button: 'right' })
  const name = page.getByLabel('Name', { exact: true })
  await expect(name).toBeFocused()
  await name.fill('Mathe 2')
  await page.getByRole('radio', { name: 'Lila' }).check()
  await page.keyboard.press('Escape')
  await expect(name).toBeHidden()
  await expect(view(page, 'Woche')).toContainText('Mathe 2')
  await expect(agenda()).toContainText('Mathe 2')

  await app.close()
  app = await start()
  page = await appWindow(app)
  await edit('Mathe 2').press('Enter')
  await expect(page.getByRole('radio', { name: 'Lila' })).toBeChecked()
  await page.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Mathematik II')
  await expect(page.getByRole('radio', { name: 'Blau' })).toBeChecked()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(edit('Mathematik II')).toBeFocused()
})

test('the search finds subjects, rooms and lecturers and leads to the lesson', async ({
  start,
  testEnv
}) => {
  savePlan(
    testEnv,
    lesson(inDays(-2), 'Statistik - Raum 9'),
    lesson(inDays(0), 'Recht - Raum 112'),
    lesson(inDays(8), 'Statistik - Raum 204', '0815-0945', 'DESCRIPTION:(Leiter/-in: Kim Muster)'),
    lesson(inDays(15), 'Statistik - Raum 9')
  )
  const page = await appWindow(await start())
  const { keyboard } = page
  const hits = page.getByRole('option')

  await keyboard.press('Control+f')
  await keyboard.type('statistik')
  await expect(hits).toHaveText([/Raum 204/, /Raum 9/, /Raum 9/])
  await keyboard.press('ArrowDown')
  await keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page.getByRole('heading', { level: 2 })).toContainText(formatDayAndMonth(inDays(15)))

  await page.getByRole('button', { name: 'Suchen' }).click()
  await keyboard.type('kim muster')
  await expect(hits).toHaveCount(1)
  await hits.click()
  await expect(view(page, 'Tag')).toContainText('Raum 204')
  await expect(page.locator('.marked')).not.toHaveCount(0)
})

test('a task waits at the next lesson of its subject that takes place, until it is ticked', async ({
  start,
  testEnv
}) => {
  const plan = (...more: string[]): string =>
    savePlan(
      testEnv,
      lesson(inDays(0), 'Statistik - Raum 9', '0000-2359'),
      lesson(inDays(2), 'Statistik - Raum 204', '0815-0945', ...more),
      lesson(inDays(9), 'Statistik - Raum 112')
    )
  plan()
  let app = await start()
  let page = await appWindow(app)
  const field = (): Locator => page.getByLabel('Neue Aufgabe für Statistik')
  await expect(field()).toHaveCount(0)
  await openSettings(page, 'Allgemein')
  await page.getByRole('switch', { name: 'Aufgaben' }).check()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await field().fill('Blatt 3 rechnen')
  await field().press('Enter')
  await expect(page.getByText('beim nächsten Termin')).toBeVisible()
  await expect(view(page, 'Tag')).not.toContainText('Blatt 3')

  await app.close()
  plan('STATUS:CANCELLED')
  app = await start()
  page = await appWindow(app)
  await page.keyboard.press('Control+f')
  await page.keyboard.type('raum 112')
  await page.keyboard.press('Enter')
  const task = view(page, 'Tag').getByRole('checkbox', { name: 'Blatt 3 rechnen' })
  await task.check()
  await expect(task).toBeChecked()
})

test('the month leads to its days and tells free ones from those that are not loaded', async ({
  start,
  testEnv
}) => {
  const year = new Date().getFullYear() + 1
  const march = new Date(year, 2, 15)
  const monday = addDays(march, -((march.getDay() + 6) % 7))
  const [thursday, free, notLoaded] = [3, 2, 4].map((i) => addDays(monday, i))
  const names = ['Recht', 'Automatisierungstechnik II', 'Statistik', 'Sport']
  savePlan(
    testEnv,
    ...names.map((name, i) => lesson(monday, `${name} - SEM 1.12`, `1${i}00-1${i}45`)),
    lesson(thursday, 'Mathematik - SEM 1.12', '1000-1045')
  )

  const app = await start()
  const page = await appWindow(app)
  const day = (date: Date): Locator =>
    page.getByRole('button', { name: ` ${formatDayAndMonth(date)} ${year}` })
  await page.getByRole('radio', { name: 'Monat' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`März ${year}`)
  await expect(day(monday).locator('[data-lesson]')).toHaveCount(3)
  await expect(day(monday)).toContainText('+1')
  await expect(day(monday).getByText('II', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(day(free)).toHaveAccessibleName(/frei$/)
  await expect(day(notLoaded)).toHaveAccessibleName(/keine Daten$/)

  const marked = view(page, 'Woche').locator('button[aria-current=true]')
  await day(monday).getByText('Statistik').dblclick()
  await expect(marked).toContainText('Statistik')
  await page.getByRole('radio', { name: 'Monat' }).click()
  await day(monday).press('Enter')
  await expect(marked).toContainText('Recht')
  await page.getByRole('radio', { name: 'Monat' }).click()

  await day(thursday).click()
  await expect(view(page, 'Tag')).toContainText('Mathematik')
  await page.getByRole('button', { name: 'Nächster Monat' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`April ${year}`)
  await page.getByRole('button', { name: 'Vorheriger Monat' }).click()
  await expect(view(page, 'Tag')).toContainText('Automatisierungstechnik II')

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(640, 500))
  await expect(view(page, 'Tag')).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('main')).toContainText('Für diesen Monat sind keine Daten vorhanden')
  await page.keyboard.press('ArrowLeft')
  await day(thursday).click()
  await expect(view(page, 'Tag')).toContainText('Mathematik')
  await expect(view(page, 'Monat')).toBeHidden()
})

const WEEK_FAULTS = `(() => {
  const lessons = [...document.querySelectorAll('section[aria-label=Woche] button:not([aria-pressed])')]
  const boxes = lessons.map((lesson) => lesson.getBoundingClientRect())
  const cut = lessons.filter((lesson) =>
    [lesson, ...lesson.children].some((e) =>
      e.scrollHeight > lesson.clientHeight + 1 || e.getBoundingClientRect().right > lesson.getBoundingClientRect().right
    )
  )
  const covered = lessons.filter((_, i) =>
    boxes.some((b, j) => j !== i &&
      b.left < boxes[i].right && boxes[i].left < b.right && b.top < boxes[i].bottom && boxes[i].top < b.bottom)
  )
  return [...cut.map((e) => 'cut off: ' + e.innerText), ...covered.map((e) => 'covered: ' + e.innerText)]
})()`
