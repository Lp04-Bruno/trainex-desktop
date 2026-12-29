import { createHash } from 'crypto'
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import path from 'path'
import { appWindow, expect, test } from './testApp'

// How a loaded version gets installed is tried with the real installer, see scripts/try-update.mjs
test('a newer version is offered, and what goes wrong on the way can be repeated', async ({
  dir,
  start
}) => {
  const installer = Buffer.alloc(300_000, 'new version')
  const sha512 = createHash('sha512').update(installer).digest('base64')
  const file = { url: 'Setup.exe', sha512, size: installer.length }
  let online = false
  let damaged = true
  const server = createServer((req, res) => {
    const asked = req.url?.split('?')[0]
    if (online && asked === '/latest.yml') {
      // JSON is YAML as well
      res.end(JSON.stringify({ version: '99.0.0', files: [file], path: file.url, sha512 }))
    } else if (online && asked === '/Setup.exe') {
      res.end(damaged ? Buffer.alloc(installer.length) : installer)
    } else {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const env = {
    TRAINEX_TEST_UPDATES: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    // Loaded versions are kept there
    LOCALAPPDATA: path.join(dir, 'local')
  }

  try {
    const offline = await start(env)
    let page = await appWindow(offline)
    await page.getByRole('button', { name: 'Einstellungen' }).click()
    await page.getByRole('tab', { name: 'Allgemein' }).click()
    // Nobody has asked for it yet
    await expect(
      page.getByText('Neue Versionen findet die App beim Start von selbst')
    ).toBeVisible()
    await page.getByRole('button', { name: 'Nach Updates suchen' }).click()
    await expect(page.getByText('Die Suche hat nicht geklappt.')).toBeVisible()
    await offline.close()

    online = true
    page = await appWindow(await start(env))
    await expect(page.getByRole('alert')).toContainText('Version 99.0.0 ist verfügbar')
    await page.getByRole('button', { name: 'Einstellungen, neue Version verfügbar' }).click()
    await page.getByRole('button', { name: 'Installieren' }).click()
    await expect(page.getByText('Das Laden hat nicht geklappt.')).toBeVisible()

    damaged = false
    await page.getByRole('button', { name: 'Installieren' }).click()
    await expect(page.getByText('Version 99.0.0 ist bereit')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Neu starten' })).toBeEnabled()
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
