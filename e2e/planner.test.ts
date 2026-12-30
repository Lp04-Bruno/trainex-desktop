import { spawn } from 'child_process'
import { once } from 'events'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import iconv from 'iconv-lite'
import type { Locator, Page } from 'playwright/test'
import { appWindow, expect, mainScript, test } from './testApp'

function inDays(days: number): { ics: string; label: string } {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  const [y, m, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) =>
    String(n).padStart(2, '0')
  )
  const label = d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })
  return { ics: `${y}${m}${day}`, label }
}

test('a small window browses the days and opens again as it was, with the saved plan', async ({
  start,
  dir
}) => {
  const [yesterday, today, free, off, later] = [-1, 0, 1, 2, 3].map(inDays)
  const file = path.join(dir, 'stundenplan.ics')
  const event = (day: string, title: string, room: string): string[] => [
    'BEGIN:VEVENT',
    `SUMMARY:${title} - ${room} - phwt_trainex`,
    `DTSTART:${day}T081500`,
    `DTEND:${day}T094500`,
    'END:VEVENT'
  ]
  const lines = [
    'BEGIN:VCALENDAR',
    ...event(yesterday.ics, 'Rechnungswesen', 'Raum 112'),
    ...event(today.ics, 'Qualitätsprüfung', 'Raum 204'),
    ...event(off.ics, 'Datenbanken', 'Labor 1').toSpliced(-1, 0, 'STATUS:CANCELLED'),
    ...event(later.ics, 'Statistik', 'Raum 9'),
    'END:VCALENDAR'
  ]
  fs.writeFileSync(file, iconv.encode(lines.join('\r\n'), 'win1252'))

  const first = await start()
  await first.evaluate(({ dialog }, filePath) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [filePath] })
  }, file)

  let page = await appWindow(first)
  const place = { x: 60, y: 40, width: 700, height: 520 }
  await first.evaluate(
    ({ BrowserWindow }, p) => BrowserWindow.getAllWindows()[0].setBounds(p),
    place
  )
  await page.getByRole('button', { name: 'Nur eine Kalenderdatei öffnen' }).click()
  const agenda = page.locator('.agenda')
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toContainText(today.label)
  await expect(agenda).toContainText('Qualitätsprüfung')
  await expect(agenda).toContainText('Raum 204')

  await page.getByRole('button', { name: 'Nächster Tag' }).click()
  await expect(title).toContainText(free.label)
  await expect(agenda).toContainText('Keine Termine')
  await expect(agenda).toContainText('um 08:15 Uhr mit Statistik in Raum 9')
  await page.getByRole('button', { name: `Zum ${later.label}` }).click()
  await expect(title).toContainText(later.label)
  await expect(agenda).toContainText('Statistik')
  await page.getByRole('button', { name: 'Vorheriger Tag' }).click()
  await expect(title).toContainText(off.label)
  await expect(agenda).toContainText('Datenbanken')
  await expect(agenda).toContainText('Abgesagt')
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await expect(title).toContainText(today.label)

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
  await expect(page.getByRole('heading', { level: 1 })).toContainText(today.label)
  await expect(page.locator('.agenda')).toContainText('Qualitätsprüfung')

  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Kalenderdateien' }).click()
  await page.getByRole('switch', { name: '„stundenplan“ anzeigen' }).uncheck()
  await page.getByRole('button', { name: 'Zum Plan' }).click()
  await expect(page.getByRole('main')).toContainText('ausgeblendet')
  await second.close()
  page = await appWindow(await start())
  await page.getByRole('button', { name: 'Zu den Kalenderdateien' }).click()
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

test('the chosen look applies at once and after a restart, with the built-in font', async ({
  start
}) => {
  const background = (page: Page): Promise<string> =>
    page.evaluate(`getComputedStyle(document.body).backgroundColor`)
  const [white, navy] = ['rgb(255, 255, 255)', 'rgb(15, 26, 38)']

  let app = await start()
  let page = await appWindow(app)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Allgemein' }).click()
  await page.getByRole('radio', { name: 'Hell' }).click()
  await expect.poll(() => background(page)).toBe(white)
  await page.getByRole('radio', { name: 'Dunkel' }).click()
  await expect.poll(() => background(page)).toBe(navy)
  expect(await page.evaluate(`document.fonts.load('600 14px Inter').then((f) => f.length)`)).toBe(1)

  await page.emulateMedia({ colorScheme: null, reducedMotion: 'reduce' })
  await page.getByRole('tab', { name: 'Lokale Daten' }).click()
  await page.getByRole('button', { name: 'Log anzeigen' }).click()
  const slides = (): Promise<string> =>
    page.evaluate(`getComputedStyle(document.querySelector('.toast')).transitionDuration`)
  expect(await slides()).toBe('0.3s, 0.4s')
  await page.getByRole('tab', { name: 'Allgemein' }).click()
  await page.getByRole('switch', { name: 'Animationen' }).uncheck()
  expect(await slides()).toBe('0s')
  await app.close()

  app = await start()
  page = await appWindow(app)
  await expect.poll(() => background(page)).toBe(navy)
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Allgemein' }).click()
  await expect(page.getByRole('switch', { name: 'Animationen' })).not.toBeChecked()

  await page.getByRole('button', { name: 'Lizenzen' }).click()
  const license = page.getByRole('dialog').getByRole('group').filter({ hasText: 'ical.js' })
  await license.locator('summary').click()
  await expect(license.getByText('Mozilla Public License')).toBeVisible()
})

test('a message stays while the mouse is on it and can be closed', async ({ start }) => {
  const page = await appWindow(await start())
  await page.clock.install()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: 'Lokale Daten' }).click()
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
  const cache = path.join(testEnv.TRAINEX_TEST_PROFILE, 'cache', 'latest.ics')
  fs.mkdirSync(path.dirname(cache), { recursive: true })
  fs.writeFileSync(
    cache,
    [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Statistik - Raum 9',
      'DESCRIPTION:Bitte Laptop mitbringen',
      `DTSTART:${today.ics}T081500`,
      `DTEND:${today.ics}T094500`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n')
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
  await expect(day).toContainText(tomorrow.label)
  await keyboard.press('t')
  await expect(day).toContainText(today.label)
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
  await expect(day).toContainText(today.label)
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
  const evil = JSON.stringify({ format: 'json', suggestedName: '../fremd.json', content: '{}' })
  await expect(page.evaluate(`window.api.exportFile(${evil})`)).rejects.toThrow('suggestedName')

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
  const profile = testEnv.TRAINEX_TEST_PROFILE
  const old = new Date(Date.now() - 9 * 86_400_000)
  const day = `${old.getFullYear() - 1}1231`
  const cache = path.join(profile, 'cache', 'latest.ics')
  fs.mkdirSync(path.dirname(cache), { recursive: true })
  fs.writeFileSync(
    cache,
    `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Test\r\nDTSTART:${day}T081500\r\nDTEND:${day}T094500\r\nEND:VEVENT\r\nEND:VCALENDAR`
  )
  fs.utimesSync(cache, old, old)
  fs.writeFileSync(
    path.join(profile, 'settings.json'),
    JSON.stringify({ version: 1, username: 'test', loginRejected: true, lastVersion: '99.0.0' })
  )

  const app = await start()
  const page = await appWindow(app)
  await expect(page.locator('.btn--danger')).toBeVisible()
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
  const items = [...document.querySelectorAll('.topbar h1, .topbar button')]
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
  const now = new Date()
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7)
  )
  const day = (i: number): Date =>
    new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
  const event = (i: number, from: string, to: string, title: string): string[] => {
    const [y, m, d] = [day(i).getFullYear(), day(i).getMonth() + 1, day(i).getDate()]
    const date = [y, m, d].map((n) => String(n).padStart(2, '0')).join('')
    const times = [`DTSTART:${date}T${from}00`, `DTEND:${date}T${to}00`]
    return ['BEGIN:VEVENT', `SUMMARY:${title} - SEM 1.12`, ...times, 'END:VEVENT']
  }
  const long = 'Betriebswirtschaftslehre und Personalwesen 2'
  const cache = path.join(testEnv.TRAINEX_TEST_PROFILE, 'cache', 'latest.ics')
  fs.mkdirSync(path.dirname(cache), { recursive: true })
  fs.writeFileSync(
    cache,
    [
      'BEGIN:VCALENDAR',
      ...event(0, '0815', '0945', long),
      ...event(0, '0900', '1900', 'Projekttag'),
      ...event(1, '1000', '1130', long),
      ...event(1, '1030', '1200', 'Wirtschaftsenglisch'),
      ...event(2, '0815', '0900', 'Kurztest'),
      ...event(3, '0815', '0945', 'Mathematik'),
      ...event(5, '0815', '0945', 'Blockseminar'),
      ...event(9, '0815', '0945', 'Statistik'),
      'END:VCALENDAR'
    ].join('\r\n')
  )

  const app = await start()
  const page = await appWindow(app)
  await expect(page.locator('.week__day')).toHaveCount(6)
  await expect(page.locator('.week__column', { hasText: 'frei' })).toHaveCount(1)
  await expect(page.locator('.week__long', { hasText: 'Projekttag' })).toContainText('09:00–19:00')
  await expect(page.locator('.week__hour').last()).toHaveText('10')

  const agenda = page.locator('.agenda')
  await page.locator('.week__lesson', { hasText: 'Wirtschaftsenglisch' }).click()
  await expect(agenda).toContainText('Wirtschaftsenglisch')
  await expect(page.locator('.week__day--selected')).toContainText(String(day(1).getDate()))

  const label = (d: Date): string =>
    d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })
  const opened = agenda.getByRole('heading', { level: 2 })
  const next = page.getByRole('button', { name: 'Nächste Woche' })
  const place = await next.boundingBox()
  await next.click()
  expect(await next.boundingBox()).toEqual(place)
  await expect(opened).toContainText(label(day(9)))
  await page.getByRole('button', { name: 'Vorherige Woche' }).click()
  await expect(opened).toContainText(label(now.getDay() === 0 ? monday : now))

  for (const width of [1100, 760, 640]) {
    await app.evaluate(
      ({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 500),
      width
    )
    await expect.poll(() => page.evaluate('innerWidth')).toBe(width)
    if (width === 640) await page.getByRole('radio', { name: 'Woche' }).click()
    await expect(page.locator('.week__lesson')).toHaveCount(7)
    expect(await page.evaluate(WEEK_FAULTS), `${width} pixels wide`).toEqual([])
  }

  await expect(agenda).toBeHidden()
  await page.locator('.week__day').nth(1).click()
  await expect(agenda).toContainText('Wirtschaftsenglisch')
  await expect(page.locator('.week')).toBeHidden()
})

test('the month leads to its days and tells free ones from those that are not loaded', async ({
  start,
  testEnv
}) => {
  const year = new Date().getFullYear() + 1
  const lesson = (day: string, hour: string, title: string): string[] => [
    'BEGIN:VEVENT',
    `SUMMARY:${title} - SEM 1.12`,
    `DTSTART:${year}${day}T${hour}0000`,
    `DTEND:${year}${day}T${hour}4500`,
    'END:VEVENT'
  ]
  const names = ['Recht', 'Automatisierungstechnik II', 'Statistik', 'Sport']
  const cache = path.join(testEnv.TRAINEX_TEST_PROFILE, 'cache', 'latest.ics')
  fs.mkdirSync(path.dirname(cache), { recursive: true })
  const lines = [
    'BEGIN:VCALENDAR',
    ...names.flatMap((name, i) => lesson('0315', `1${i}`, name)),
    ...lesson('0318', '10', 'Mathematik'),
    'END:VCALENDAR'
  ]
  fs.writeFileSync(cache, lines.join('\r\n'))

  const app = await start()
  const page = await appWindow(app)
  const day = (date: string): Locator => page.getByRole('button', { name: ` ${date} ${year}` })
  await page.getByRole('radio', { name: 'Monat' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`März ${year}`)
  await expect(day('15. März').locator('.month__lesson')).toHaveCount(3)
  await expect(day('15. März')).toContainText('+1')
  await expect(day('15. März').getByText('II', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(day('17. März')).toHaveAccessibleName(/frei$/)
  await expect(day('19. März')).toHaveAccessibleName(/keine Daten$/)

  const marked = page.locator('.week__lesson--marked')
  await day('15. März').getByText('Statistik').dblclick()
  await expect(marked).toContainText('Statistik')
  await page.getByRole('radio', { name: 'Monat' }).click()
  await day('15. März').press('Enter')
  await expect(marked).toContainText('Recht')
  await page.getByRole('radio', { name: 'Monat' }).click()

  await day('18. März').click()
  await expect(page.locator('.agenda')).toContainText('Mathematik')
  await page.getByRole('button', { name: 'Nächster Monat' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`April ${year}`)
  await page.getByRole('button', { name: 'Vorheriger Monat' }).click()
  await expect(page.locator('.agenda')).toContainText('Automatisierungstechnik II')

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(640, 500))
  await expect(page.locator('.agenda')).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('main')).toContainText('Für diesen Monat sind keine Daten vorhanden')
  await page.keyboard.press('ArrowLeft')
  await day('18. März').click()
  await expect(page.locator('.agenda')).toContainText('Mathematik')
  await expect(page.locator('.month')).toBeHidden()
})

const WEEK_FAULTS = `(() => {
  const lessons = [...document.querySelectorAll('.week__lesson')]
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
