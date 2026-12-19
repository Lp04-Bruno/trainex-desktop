import { defineConfig } from 'playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  reporter: 'list',
  forbidOnly: Boolean(process.env.CI)
})
