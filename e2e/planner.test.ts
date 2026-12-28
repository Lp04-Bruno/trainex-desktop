import { spawn } from 'child_process'
import { once } from 'events'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import iconv from 'iconv-lite'
import type { Page } from 'playwright/test'
import { expect, mainScript, test } from './testApp'

function inDays(days: number): { ics: string; label: string } {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  const [y, m, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) =>
    String(n).padStart(2, '0')
  )
  return { ics: `${y}${m}${day}`, label: `${day}.${m}.${y}` }
}

test('opens on today, browses across a free day and shows the saved plan after a restart', async ({
  start,
  dir
}) => {
  const [yesterday, today, free, later] = [inDays(-1), inDays(0), inDays(1), inDays(2)]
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
    ...event(later.ics, 'Datenbanken', 'Labor 1').toSpliced(-1, 0, 'STATUS:CANCELLED'),
    'END:VCALENDAR'
  ]
  fs.writeFileSync(file, iconv.encode(lines.join('\r\n'), 'win1252'))

  const first = await start()
  await first.evaluate(({ dialog }, filePath) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [filePath] })
  }, file)

  let page = await first.firstWindow()
  await page.getByRole('button', { name: 'ICS importieren' }).click()
  const agenda = page.locator('.agenda')
  await expect(agenda).toContainText(today.label)
  await expect(agenda).toContainText('Qualitätsprüfung')
  await expect(agenda).toContainText('Raum 204')

  await page.getByRole('button', { name: '→' }).click()
  await expect(agenda).toContainText(free.label)
  await expect(agenda).toContainText('Keine Termine')
  await page.getByRole('button', { name: '→' }).click()
  await expect(agenda).toContainText(later.label)
  await expect(agenda).toContainText('Datenbanken')
  await expect(agenda).toContainText('Abgesagt')

  await first.close()
  page = await (await start()).firstWindow()
  await expect(page.locator('.agenda')).toContainText(today.label)
  await expect(page.locator('.agenda')).toContainText('Qualitätsprüfung')
  await expect(page.locator('.status')).toContainText('Stand: heute')
})

test('a second start brings the open window back instead of opening another one', async ({
  start,
  testEnv
}) => {
  const first = await start()
  await first.firstWindow()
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

test('the chosen theme applies at once and after a restart, with the built-in font', async ({
  start
}) => {
  const background = (page: Page): Promise<string> =>
    page.evaluate(`getComputedStyle(document.body).backgroundColor`)
  const [white, navy] = ['rgb(255, 255, 255)', 'rgb(15, 26, 38)']

  let app = await start()
  let page = await app.firstWindow()
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('radio', { name: 'Hell' }).click()
  await expect.poll(() => background(page)).toBe(white)
  await page.getByRole('radio', { name: 'Dunkel' }).click()
  await expect.poll(() => background(page)).toBe(navy)
  expect(await page.evaluate(`document.fonts.load('600 14px Inter').then((f) => f.length)`)).toBe(1)
  await app.close()

  app = await start()
  page = await app.firstWindow()
  await expect.poll(() => background(page)).toBe(navy)
})

test('invalid requests and dropped files do not get through', async ({ start, dir }) => {
  const file = path.join(dir, 'fremd.html')
  fs.writeFileSync(file, '<h1>Fremde Seite</h1>')
  const electronApp = await start()
  const page = await electronApp.firstWindow()
  await expect(page.locator('.agenda')).toBeVisible()

  // Requests with invalid input never reach the save dialog
  await electronApp.evaluate(({ dialog }) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: true, filePath: '' })
  })
  const evil = JSON.stringify({ format: 'json', suggestedName: '../fremd.json', content: '{}' })
  await expect(page.evaluate(`window.api.exportFile(${evil})`)).rejects.toThrow('suggestedName')

  // Dropping a file makes Chromium navigate to it
  await page.evaluate(`location.href = ${JSON.stringify(pathToFileURL(file).href)}`)
  expect(await page.evaluate(`window.open('about:blank')`)).toBeNull()

  // Asked through Electron, since Playwright keeps waiting for the page that was turned away
  const shown = await electronApp.evaluate(async ({ BrowserWindow }) => {
    const { webContents } = BrowserWindow.getAllWindows()[0]
    return {
      url: webContents.getURL(),
      agenda: await webContents.executeJavaScript(`Boolean(document.querySelector('.agenda'))`)
    }
  })
  expect(shown).toEqual({ url: expect.stringContaining('/out/renderer/index.html'), agenda: true })
})
