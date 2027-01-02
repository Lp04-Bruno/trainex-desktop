import { createHash } from 'crypto'
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import fs from 'fs'
import path from 'path'
import { appWindow, expect, openSettings, test } from './testApp'

test('a newer version is offered, and what goes wrong on the way can be repeated', async ({
  dir,
  start
}) => {
  const installer = Buffer.alloc(300_000, 'new version')
  const sha512 = createHash('sha512').update(installer).digest('base64')
  const file = { url: 'Setup.exe', sha512, size: installer.length }
  let online = false
  let version = '1.0.0'
  let damaged = true
  const server = createServer((req, res) => {
    const asked = req.url?.split('?')[0]
    if (online && asked === '/latest.yml') {
      res.end(JSON.stringify({ version, files: [file], path: file.url, sha512 }))
    } else if (online && asked === '/Setup.exe') {
      res.end(damaged ? Buffer.alloc(installer.length) : installer)
    } else {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const env = {
    TRAINEX_TEST_UPDATES: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    LOCALAPPDATA: path.join(dir, 'local')
  }

  try {
    const offline = await start(env)
    let page = await appWindow(offline)
    await openSettings(page, 'Über')
    await expect(page.getByText('Beim Start sucht die App automatisch nach Updates')).toBeVisible()
    await page.getByRole('button', { name: 'Nach Updates suchen' }).click()
    await expect(page.getByText('Die Suche ist fehlgeschlagen.')).toBeVisible()
    online = true
    await page.getByRole('button', { name: 'Nach Updates suchen' }).click()
    await expect(page.getByRole('alert')).toHaveText('Du verwendest bereits die neueste Version.')
    await offline.close()

    version = '99.0.0'
    page = await appWindow(await start(env))
    await expect(page.getByRole('alert')).toContainText('Version 99.0.0 ist verfügbar')
    await expect(
      page.getByRole('button', { name: 'Einstellungen, neue Version verfügbar' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Ansehen' }).click()
    await page.getByRole('button', { name: 'Installieren' }).click()
    await expect(page.getByText('Der Download ist fehlgeschlagen.')).toBeVisible()

    damaged = false
    await page.getByRole('button', { name: 'Installieren' }).click()
    await expect(page.getByText('Version 99.0.0 ist bereit')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Neu starten' })).toBeEnabled()
  } finally {
    server.close()
    server.closeAllConnections()
  }
})

test('after an update, everything since the last version is shown once', async ({ dir, start }) => {
  const profile = path.join(dir, 'profile')
  fs.mkdirSync(profile)
  const settings = { version: 1, username: '', autoRefreshEnabled: false }
  fs.writeFileSync(path.join(profile, 'settings.json'), JSON.stringify(settings))

  const updated = await start()
  let page = await appWindow(updated)
  const news = page.getByRole('dialog', { name: 'Das ist neu' })
  await expect(news.getByRole('heading', { name: 'Version 1.1.0' })).toBeVisible()
  await expect(news.getByRole('heading', { name: 'Version 1.0.1' })).toBeAttached()
  await page.keyboard.press('Escape')
  await expect(news).toHaveCount(0)
  await updated.close()

  page = await appWindow(await start())
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
