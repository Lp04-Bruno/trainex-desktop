import fs from 'fs'
import os from 'os'
import path from 'path'
import {
  _electron,
  expect,
  test as base,
  type ElectronApplication,
  type Page
} from 'playwright/test'

export { expect }

export const mainScript = path.join(__dirname, 'main.cjs')

/**
 * The window of the app, once it is shown with everything loaded. firstWindow() may also be the
 * hidden one that a sync opens and closes.
 */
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

type Fixtures = {
  /** An empty folder for this test, the profile of the app lies in it. */
  dir: string
  testEnv: Record<string, string>
  /** Starts the built app with the test's own profile; it is closed after the test. */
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
        // Otherwise Playwright pretends that every page is light
        colorScheme: null
      })
      app.process().stdout?.on('data', (d) => output.push(String(d)))
      app.process().stderr?.on('data', (d) => output.push(String(d)))
      app.on('console', (m) => output.push(`[${m.type()}] ${m.text()}\n`))
      return app
    })

    const lastApp = app as ElectronApplication | null
    // Keep what the app showed and printed when a test fails, for runs without a screen
    if (testInfo.status !== testInfo.expectedStatus) {
      for (const [i, page] of (lastApp?.windows() ?? []).entries()) {
        await page.screenshot({ path: testInfo.outputPath(`window-${i}.png`) }).catch(() => {})
      }
      await testInfo.attach('app-output', { body: output.join(''), contentType: 'text/plain' })
    }
    await lastApp?.close()
  }
})
