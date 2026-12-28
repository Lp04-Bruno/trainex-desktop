import { defineConfig } from 'playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // Each test starts Electron, which is slow on CI runners
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // On GitHub the errors also appear as annotations of the run
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  forbidOnly: Boolean(process.env.CI)
})
