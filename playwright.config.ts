import { defineConfig } from 'playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // Each test starts Electron, which is slow on CI runners
  timeout: 60_000,
  reporter: 'list',
  forbidOnly: Boolean(process.env.CI)
})
