import fs from 'fs'
import os from 'os'
import path from 'path'
import {
  _electron,
  expect,
  test as base,
  type ElectronApplication,
  type Locator,
  type Page
} from 'playwright/test'
import { addDays, dayKeyFromDate } from '../src/shared/date'

export { expect }

export const mainScript = path.join(__dirname, 'main.cjs')

export async function appWindow(app: ElectronApplication): Promise<Page> {
  const find = (): Page | undefined =>
    app.windows().find((page) => page.url().endsWith('/out/renderer/index.html'))
  await expect.poll(find).toBeTruthy()
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((w) => w.isVisible()))
    )
    .toBe(true)
  return find()!
}

export const view = (page: Page, name: 'Tag' | 'Woche' | 'Monat'): Locator =>
  page.getByRole('region', { name })

export async function openSettings(page: Page, tab: string): Promise<void> {
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await page.getByRole('tab', { name: tab }).click()
}

export async function chooseFile(
  app: ElectronApplication,
  file: string,
  ics: string
): Promise<void> {
  fs.writeFileSync(file, ics, 'latin1')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [filePath] })
  }, file)
}

export const inDays = (days: number): Date =>
  addDays(new Date(new Date().setHours(0, 0, 0, 0)), days)

/** A lesson as TraiNex writes it. `title` is "subject - room", `more` are further lines. */
export function lesson(day: Date, title: string, times = '0815-0945', ...more: string[]): string {
  const [from, to] = times.split('-').map((time) => `${dayKeyFromDate(day)}T${time}00`)
  return [
    'BEGIN:VEVENT',
    `SUMMARY:${title} - phwt_trainex`,
    `DTSTART:${from.replaceAll('-', '')}`,
    `DTEND:${to.replaceAll('-', '')}`,
    ...more,
    'END:VEVENT'
  ].join('\r\n')
}

export const calendar = (...lessons: string[]): string =>
  ['BEGIN:VCALENDAR', ...lessons, 'END:VCALENDAR'].join('\r\n')

export function savePlan(testEnv: Record<string, string>, ...lessons: string[]): string {
  const file = path.join(testEnv.TRAINEX_TEST_PROFILE, 'cache', 'latest.ics')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, calendar(...lessons))
  return file
}

type Fixtures = {
  dir: string
  testEnv: Record<string, string>
  start: (env?: Record<string, string>) => Promise<ElectronApplication>
}

export const test = base.extend<Fixtures>({
  // Playwright requires the fixtures argument as a destructuring pattern, even when it is empty
  // eslint-disable-next-line no-empty-pattern
  dir: async ({}, provide) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-app-'))
    await provide(dir)
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  },

  testEnv: async ({ dir }, provide) => {
    const env = {
      ...process.env,
      TRAINEX_TEST_PROFILE: path.join(dir, 'profile'),
      TRAINEX_TEST_NOTICES: '1'
    }
    await provide(env as Record<string, string>)
  },

  start: async ({ testEnv }, provide, testInfo) => {
    let app: ElectronApplication | null = null
    const output: string[] = []

    await provide(async (env = {}) => {
      app = await _electron.launch({
        args: [mainScript],
        env: { ...testEnv, ...env },
        colorScheme: null
      })
      app.process().stdout?.on('data', (d) => output.push(String(d)))
      app.process().stderr?.on('data', (d) => output.push(String(d)))
      app.on('console', (m) => output.push(`[${m.type()}] ${m.text()}\n`))
      return app
    })

    const lastApp = app as ElectronApplication | null
    if (testInfo.status !== testInfo.expectedStatus) {
      for (const [i, page] of (lastApp?.windows() ?? []).entries()) {
        await page.screenshot({ path: testInfo.outputPath(`window-${i}.png`) }).catch(() => {})
      }
      await testInfo.attach('app-output', { body: output.join(''), contentType: 'text/plain' })
    }
    await lastApp?.close()
  }
})
