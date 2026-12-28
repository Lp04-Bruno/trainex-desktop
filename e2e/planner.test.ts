import { spawn } from 'child_process'
import { once } from 'events'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { pathToFileURL } from 'url'
import iconv from 'iconv-lite'
import { _electron, expect, test, type ElectronApplication } from 'playwright/test'

let dir = ''
let app: ElectronApplication | null = null
let output: string[] = []

test.beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-app-'))
  output = []
})

// Playwright requires the fixtures argument as a destructuring pattern, even when it is empty
// eslint-disable-next-line no-empty-pattern
test.afterEach(async ({}, testInfo) => {
  // Keep what the app showed and printed when a test fails, for runs without a screen
  if (testInfo.status !== testInfo.expectedStatus) {
    const page = app?.windows()[0]
    if (page) await page.screenshot({ path: testInfo.outputPath('window.png') }).catch(() => {})
    await testInfo.attach('app-output', { body: output.join(''), contentType: 'text/plain' })
  }
  await app?.close()
  app = null
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

const mainScript = path.join(__dirname, 'main.cjs')
const testEnv = (): Record<string, string> =>
  ({ ...process.env, TRAINEX_TEST_PROFILE: path.join(dir, 'profile') }) as Record<string, string>

async function start(): Promise<ElectronApplication> {
  app = await _electron.launch({ args: [mainScript], env: testEnv() })
  app.process().stdout?.on('data', (d) => output.push(String(d)))
  app.process().stderr?.on('data', (d) => output.push(String(d)))
  app.on('console', (m) => output.push(`[${m.type()}] ${m.text()}\n`))
  return app
}

function inDays(days: number): { ics: string; label: string } {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  const [y, m, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) =>
    String(n).padStart(2, '0')
  )
  return { ics: `${y}${m}${day}`, label: `${day}.${m}.${y}` }
}

test('opens on today, browses across a free day and shows the saved plan after a restart', async () => {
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

test('a second start brings the open window back instead of opening another one', async () => {
  const first = await start()
  await first.firstWindow()
  await first.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize())

  const electron = await first.evaluate(() => process.execPath)
  const [code] = await once(
    spawn(electron, [mainScript], { env: testEnv(), timeout: 15_000 }),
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

test('invalid requests and dropped files do not get through', async () => {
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
