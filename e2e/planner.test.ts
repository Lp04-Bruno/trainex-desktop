import fs from 'fs'
import os from 'os'
import path from 'path'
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

async function start(): Promise<ElectronApplication> {
  const env = { ...process.env, TRAINEX_TEST_PROFILE: path.join(dir, 'profile') } as Record<
    string,
    string
  >
  app = await _electron.launch({ args: [path.join(__dirname, 'main.cjs')], env })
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
    ...event(later.ics, 'Datenbanken', 'Labor 1'),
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

  await first.close()
  page = await (await start()).firstWindow()
  await expect(page.locator('.agenda')).toContainText(today.label)
  await expect(page.locator('.agenda')).toContainText('Qualitätsprüfung')
  await expect(page.locator('.status')).toContainText('Stand: heute')
})
